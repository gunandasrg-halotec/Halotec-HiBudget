/** US-39 — tarik hutang & kewajiban terbuka dari Jurnal ke D1 (API-21, FR-14f, FR-35a, ENT-33). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let dokId: string;
let menit = 0;
const idAkun = new Map<string, string>();

const JT = 1_000_000;
const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

type BarisUji =
  | { akun: string; outstanding: number }
  | { supplier: string; outstanding: number; billNumber?: string; dueDate?: string };

/** Satu impor hutang terbuka (sync_run + ap_open), mulai berurutan. */
async function impor(potret: string, baris: BarisUji[]) {
  const jalan = await l.prisma.sinkronisasiRun.create({
    data: {
      source: 'mcp',
      status: 'selesai',
      startedAt: new Date(Date.UTC(2026, 11, 1, 0, ++menit)),
    },
  });
  await l.prisma.hutangTerbuka.createMany({
    data: baris.map((b) => ({
      snapshotDate: tgl(potret),
      ...('akun' in b
        ? { sourceKind: 'neraca' as const, accountId: idAkun.get(b.akun)! }
        : {
            sourceKind: 'aging' as const,
            supplier: b.supplier,
            billNumber: b.billNumber ?? null,
            dueDate: b.dueDate ? tgl(b.dueDate) : null,
          }),
      amount: b.outstanding,
      outstanding: b.outstanding,
      source: 'mcp' as const,
      syncRunId: jalan.id,
    })),
  });
}

interface BarisJawab {
  id: string;
  label: string;
  keterangan: string;
  refType: string | null;
  refId: string | null;
  bulan: string[];
  total: string;
}

async function bacaBagian(kuki: string[], kode: string): Promise<BarisJawab[]> {
  const res = await minta(l, kuki).get('annual/2027/cash');
  expect(res.status).toBe(200);
  return res.body.bagian.find((b: { kode: string }) => b.kode === kode).baris;
}
const bacaD1 = (kuki: string[]) => bacaBagian(kuki, 'D1');

const cari = (baris: BarisJawab[], label: string) => baris.find((b) => b.label === label)!;
const bulanDengan = (isi: Record<number, number>) =>
  Array.from({ length: 12 }, (_, i) => ((isi[i + 1] ?? 0) * JT).toFixed(2));

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t27 = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: '1000000000' },
  });
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
  });
  dokId = dok.id;
  for (const [code, name] of [
    ['2-14100', 'Income Tax (PPh 21)'],
    ['2-15000', 'BPJS Payable'],
    ['2-18500', 'The Others - Payable'],
  ]) {
    const a = await l.prisma.akun.upsert({
      where: { code: code! },
      create: { code: code!, name: name!, type: 'liability' },
      update: { name: name! },
    });
    idAkun.set(code!, a.id);
  }
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-21 POST /annual/:year/cash/pull-aging — hutang & kewajiban (US-39)', () => {
  it('tanpa potret piutang maupun hutang sebelum 1 Jan → 422', async () => {
    await impor('2027-01-15', [{ akun: '2-15000', outstanding: 9 * JT }]);
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.status).toBe(422);
    expect(res.body.pesan).toContain('Belum ada data piutang terbuka maupun hutang');
  });

  it('hanya hutang tanpa piutang: umur hutang kosong, neraca tetap masuk D1 pada Januari', async () => {
    await impor('2026-11-30', [
      { akun: '2-14100', outstanding: 20 * JT },
      { akun: '2-15000', outstanding: 80 * JT },
      { akun: '2-18500', outstanding: 0 },
    ]);
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      piutang: null,
      hutang: {
        potret: '2026-11-30',
        ditambah: 2,
        diperbarui: 0,
        dihapus: 0,
        total: 2,
        sisa: (100 * JT).toFixed(2),
        peringatan: ['potret_belum_31_desember'],
      },
    });

    const d1 = await bacaD1(amf.kuki);
    expect(d1.map((b) => b.label)).toEqual(['2-14100 Income Tax (PPh 21)', '2-15000 BPJS Payable']);
    const bpjs = cari(d1, '2-15000 BPJS Payable');
    expect(bpjs).toMatchObject({ refType: 'ap_open', bulan: bulanDengan({ 1: 80 }) });
    expect(bpjs.keterangan).toBe('Kewajiban 2026 · neraca · sisa 80.000.000');

    const baris = await l.prisma.barisKasTahunan.findUnique({ where: { id: bpjs.id } });
    expect(baris).toMatchObject({
      section: 'D1',
      source: 'jurnal',
      refType: 'ap_open',
      accountId: idAkun.get('2-15000'),
    });

    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: dokId, action: 'kas_tahunan.hutang_ditarik' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.summary).toContain('2 ditambah');
    expect(
      await l.prisma.logAudit.count({
        where: { entityId: dokId, action: 'kas_tahunan.piutang_ditarik' },
      }),
    ).toBe(0);
  });

  it('API-19: jadwal bayar tidak boleh melebihi sisa (400); keterangan menyebut yang belum dijadwalkan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const bpjs = cari(await bacaD1(amf.kuki), '2-15000 BPJS Payable');

    const lebih = await m.patch('annual/2027/cash/lines', {
      perubahan: [{ lineId: bpjs.id, month: 2, amount: '1' }],
    });
    expect(lebih.status).toBe(400);
    expect(lebih.body.kode).toBe('ERR-01');
    expect(lebih.body.pesan).toContain('melebihi sisa kewajiban 80.000.000');

    const ok = await m.patch('annual/2027/cash/lines', {
      perubahan: [
        { lineId: bpjs.id, month: 1, amount: String(50 * JT) },
        { lineId: bpjs.id, month: 2, amount: String(20 * JT) },
      ],
    });
    expect(ok.status).toBe(200);
    const sesudah = cari(await bacaD1(amf.kuki), '2-15000 BPJS Payable');
    expect(sesudah.bulan).toEqual(bulanDengan({ 1: 50, 2: 20 }));
    expect(sesudah.keterangan).toBe(
      'Kewajiban 2026 · neraca · sisa 80.000.000 · belum dijadwalkan 10.000.000',
    );
  });

  it('umur hutang + neraca: per tagihan pada bulan jatuh tempo; tarik ulang idempoten', async () => {
    // Potret lebih baru dari dua impor terpisah: neraca lalu umur hutang.
    await impor('2026-12-31', [
      { akun: '2-15000', outstanding: 80 * JT },
      { akun: '2-18500', outstanding: 40 * JT },
    ]);
    await impor('2026-12-31', [
      {
        supplier: 'PT Pemasok A',
        billNumber: 'BILL/26/07',
        outstanding: 90 * JT,
        dueDate: '2027-03-10',
      },
      { supplier: 'CV Pemasok B', outstanding: 15 * JT },
    ]);
    // Piutang juga ada: keduanya ditarik dalam satu panggilan.
    const jalan = await l.prisma.sinkronisasiRun.create({
      data: { source: 'mcp', status: 'selesai', startedAt: new Date(Date.UTC(2026, 11, 2)) },
    });
    await l.prisma.piutangTerbuka.create({
      data: {
        snapshotDate: tgl('2026-12-31'),
        granularity: 'customer',
        customer: 'PT Pelanggan',
        amount: 30 * JT,
        outstanding: 30 * JT,
        source: 'mcp',
        syncRunId: jalan.id,
      },
    });

    const amf = await masukSebagai(l, 'amf');
    const lamaBpjs = cari(await bacaD1(amf.kuki), '2-15000 BPJS Payable');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.status).toBe(200);
    expect(res.body.piutang).toMatchObject({ potret: '2026-12-31', ditambah: 1, total: 1 });
    expect(res.body.hutang).toEqual({
      potret: '2026-12-31',
      ditambah: 3,
      diperbarui: 1,
      dihapus: 1,
      total: 4,
      sisa: (225 * JT).toFixed(2),
      peringatan: [],
    });

    const d1 = await bacaD1(amf.kuki);
    // Umur hutang dahulu (jatuh tempo terdekat, tanpa tanggal di akhir), lalu neraca per kode.
    expect(d1.map((b) => b.label)).toEqual([
      'BILL/26/07 · PT Pemasok A',
      'CV Pemasok B',
      '2-15000 BPJS Payable',
      '2-18500 The Others - Payable',
    ]);
    const tagihan = cari(d1, 'BILL/26/07 · PT Pemasok A');
    expect(tagihan.bulan).toEqual(bulanDengan({ 3: 90 }));
    expect(tagihan.keterangan).toBe('Kewajiban 2026 · umur hutang · sisa 90.000.000');
    expect(cari(d1, 'CV Pemasok B').bulan).toEqual(bulanDengan({ 1: 15 }));
    const bpjs = cari(d1, '2-15000 BPJS Payable');
    expect(bpjs.id).toBe(lamaBpjs.id);
    expect(bpjs.refId).not.toBe(lamaBpjs.refId);
    expect(bpjs.bulan).toEqual(bulanDengan({ 1: 50, 2: 20 }));

    const ulang = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(ulang.body.hutang).toMatchObject({ ditambah: 0, diperbarui: 4, dihapus: 0, total: 4 });
    expect(ulang.body.piutang).toMatchObject({ ditambah: 0, diperbarui: 1 });
    const lagi = await bacaD1(amf.kuki);
    expect(lagi.map((b) => b.id).sort()).toEqual(d1.map((b) => b.id).sort());
    expect(cari(lagi, '2-15000 BPJS Payable').bulan).toEqual(bulanDengan({ 1: 50, 2: 20 }));

    // B1 piutang ikut terisi; pengeluaran D menghitung D1.
    expect((await bacaBagian(amf.kuki, 'B1')).map((b) => b.label)).toEqual(['PT Pelanggan']);
    const kas = await minta(l, amf.kuki).get('annual/2027/cash');
    const d1Total = kas.body.bagian.find((b: { kode: string }) => b.kode === 'D1').total;
    expect(d1Total).toBe((225 * JT - 10 * JT).toFixed(2));
  });

  it('hanya AMF: GAF dan staf ditolak 403', async () => {
    for (const [peran, cakupan] of [
      ['gaf', 'all'],
      ['staff_mdn', 'medan'],
    ] as const) {
      const u = await masukSebagai(l, peran, cakupan);
      expect((await minta(l, u.kuki).post('annual/2027/cash/pull-aging')).status).toBe(403);
    }
  });

  it('dokumen diajukan menolak penarikan (409); berlaku dicatat sebagai penyesuaian', async () => {
    const amf = await masukSebagai(l, 'amf');
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'diajukan' } });
    expect((await minta(l, amf.kuki).post('annual/2027/cash/pull-aging')).status).toBe(409);

    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'berlaku' } });
    expect((await minta(l, amf.kuki).post('annual/2027/cash/pull-aging')).status).toBe(200);
    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: dokId, action: 'kas_tahunan.hutang_ditarik' },
      orderBy: { at: 'desc' },
    });
    expect(audit!.summary).toContain('setelah Berlaku');
  });
});
