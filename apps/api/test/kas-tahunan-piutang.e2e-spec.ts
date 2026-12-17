/** US-36 — tarik piutang terbuka dari Jurnal ke B1 (API-21, FR-14e, FR-35a, ENT-32). */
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

const JT = 1_000_000;
const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

interface BarisUji {
  customer: string;
  outstanding: number;
  invoiceNumber?: string;
  dueDate?: string;
}

/** Satu impor piutang terbuka (sync_run + ar_open), mulai berurutan. */
async function impor(potret: string, rincian: 'invoice' | 'customer', baris: BarisUji[]) {
  const jalan = await l.prisma.sinkronisasiRun.create({
    data: {
      source: 'mcp',
      status: 'selesai',
      startedAt: new Date(Date.UTC(2026, 11, 1, 0, ++menit)),
    },
  });
  await l.prisma.piutangTerbuka.createMany({
    data: baris.map((b) => ({
      snapshotDate: tgl(potret),
      granularity: rincian,
      invoiceNumber: b.invoiceNumber ?? null,
      dueDate: b.dueDate ? tgl(b.dueDate) : null,
      customer: b.customer,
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

async function bacaB1(kuki: string[]): Promise<BarisJawab[]> {
  const res = await minta(l, kuki).get('annual/2027/cash');
  expect(res.status).toBe(200);
  return res.body.bagian[0].baris;
}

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
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-21 POST /annual/:year/cash/pull-aging — piutang (US-36)', () => {
  it('tanpa potret piutang sebelum 1 Jan → 422 dengan pesan jelas', async () => {
    // Potret sesudah 1 Jan 2027 tidak dipakai.
    await impor('2027-01-15', 'customer', [{ customer: 'PT Kelak', outstanding: 9 * JT }]);
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.status).toBe(422);
    expect(res.body.pesan).toContain('Belum ada data piutang terbuka');
  });

  it('per pelanggan: satu baris B1 per pelanggan, sisa 0 diabaikan, jadwal awal Januari', async () => {
    await impor('2026-11-30', 'customer', [
      { customer: 'PT A', outstanding: 300 * JT },
      { customer: 'PT B', outstanding: 120 * JT },
      { customer: 'PT Lunas', outstanding: 0 },
    ]);
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      piutang: {
        potret: '2026-11-30',
        ditambah: 2,
        diperbarui: 0,
        dihapus: 0,
        total: 2,
        sisa: (420 * JT).toFixed(2),
        peringatan: ['potret_belum_31_desember'],
      },
      // Belum ada potret hutang (US-39): bagian hutang kosong, piutang tetap ditarik.
      hutang: null,
    });

    // K-52: potret 30 November → catatan pada bagian B1 di tab Kas Tahunan.
    const kas = await minta(l, amf.kuki).get('annual/2027/cash');
    expect(kas.body.bagian[0].peringatan).toEqual([
      'Posisi per tanggal tarik, bukan 31 Desember — tarik ulang setelah tutup buku.',
    ]);

    const b1 = await bacaB1(amf.kuki);
    expect(b1.map((b) => b.label).sort()).toEqual(['PT A', 'PT B']);
    const a = cari(b1, 'PT A');
    expect(a).toMatchObject({ refType: 'ar_open', bulan: bulanDengan({ 1: 300 }) });
    expect(a.keterangan).toBe('Invoice 2026 · per pelanggan · sisa 300.000.000');

    const baris = await l.prisma.barisKasTahunan.findUnique({ where: { id: a.id } });
    expect(baris).toMatchObject({ section: 'B1', source: 'jurnal', refType: 'ar_open' });

    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: dokId, action: 'kas_tahunan.piutang_ditarik' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.summary).toContain('2 ditambah');
  });

  it('API-19: jadwal tidak boleh melebihi sisa piutang (400); keterangan menyebut yang belum dijadwalkan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const b = cari(await bacaB1(amf.kuki), 'PT B');

    const lebih = await m.patch('annual/2027/cash/lines', {
      perubahan: [{ lineId: b.id, month: 4, amount: '1' }],
    });
    expect(lebih.status).toBe(400);
    expect(lebih.body.kode).toBe('ERR-01');
    expect(lebih.body.pesan).toContain('sisa piutang 120.000.000');

    const ok = await m.patch('annual/2027/cash/lines', {
      perubahan: [
        { lineId: b.id, month: 1, amount: String(80 * JT) },
        { lineId: b.id, month: 3, amount: String(20 * JT) },
      ],
    });
    expect(ok.status).toBe(200);
    const sesudah = cari(await bacaB1(amf.kuki), 'PT B');
    expect(sesudah.bulan).toEqual(bulanDengan({ 1: 80, 3: 20 }));
    expect(sesudah.keterangan).toBe(
      'Invoice 2026 · per pelanggan · sisa 120.000.000 · belum dijadwalkan 20.000.000',
    );
  });

  it('tarik ulang idempoten: jadwal dipertahankan, ref diperbarui, yang lunas dihapus', async () => {
    await impor('2026-12-31', 'customer', [
      { customer: 'PT B', outstanding: 120 * JT },
      { customer: 'PT C', outstanding: 50 * JT },
    ]);
    const amf = await masukSebagai(l, 'amf');
    const lamaB = cari(await bacaB1(amf.kuki), 'PT B');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.body.piutang).toMatchObject({
      potret: '2026-12-31',
      ditambah: 1,
      diperbarui: 1,
      dihapus: 1,
      total: 2,
      peringatan: [],
    });
    // Setelah tarik ulang per 31 Desember, catatan hilang.
    const kasBaru = await minta(l, amf.kuki).get('annual/2027/cash');
    expect(kasBaru.body.bagian[0].peringatan).toBeUndefined();

    const b1 = await bacaB1(amf.kuki);
    expect(b1.map((b) => b.label).sort()).toEqual(['PT B', 'PT C']);
    const b = cari(b1, 'PT B');
    expect(b.id).toBe(lamaB.id);
    expect(b.refId).not.toBe(lamaB.refId);
    expect(b.bulan).toEqual(bulanDengan({ 1: 80, 3: 20 }));
    expect(cari(b1, 'PT C').bulan).toEqual(bulanDengan({ 1: 50 }));

    const ulang = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(ulang.body.piutang).toMatchObject({ ditambah: 0, diperbarui: 2, dihapus: 0 });
    expect(cari(await bacaB1(amf.kuki), 'PT B').bulan).toEqual(bulanDengan({ 1: 80, 3: 20 }));
  });

  it('per invoice: label "<nomor> · <pelanggan>", jadwal awal pada bulan jatuh tempo 2027', async () => {
    await impor('2026-12-31', 'invoice', [
      {
        invoiceNumber: 'INV/26/001',
        customer: 'PT B',
        outstanding: 70 * JT,
        dueDate: '2027-02-10',
      },
      {
        invoiceNumber: 'INV/26/002',
        customer: 'PT C',
        outstanding: 50 * JT,
        dueDate: '2026-12-15',
      },
    ]);
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(res.body.piutang).toMatchObject({ ditambah: 2, diperbarui: 0, dihapus: 2, total: 2 });

    const b1 = await bacaB1(amf.kuki);
    // Urut jatuh tempo: INV/26/002 (Des 2026) lebih dahulu.
    expect(b1.map((b) => b.label)).toEqual(['INV/26/002 · PT C', 'INV/26/001 · PT B']);
    const i1 = cari(b1, 'INV/26/001 · PT B');
    expect(i1.bulan).toEqual(bulanDengan({ 2: 70 }));
    expect(i1.keterangan).toBe('Invoice 2026 · sisa 70.000.000');
    expect(cari(b1, 'INV/26/002 · PT C').bulan).toEqual(bulanDengan({ 1: 50 }));

    // Jadwal yang diubah tetap ada setelah tarik ulang.
    await minta(l, amf.kuki).patch('annual/2027/cash/lines', {
      perubahan: [
        { lineId: i1.id, month: 2, amount: String(30 * JT) },
        { lineId: i1.id, month: 5, amount: String(40 * JT) },
      ],
    });
    const ulang = await minta(l, amf.kuki).post('annual/2027/cash/pull-aging');
    expect(ulang.body.piutang).toMatchObject({ ditambah: 0, diperbarui: 2, dihapus: 0 });
    expect(cari(await bacaB1(amf.kuki), 'INV/26/001 · PT B').bulan).toEqual(
      bulanDengan({ 2: 30, 5: 40 }),
    );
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

  it('dokumen diajukan menolak penarikan (ERR-03, 409); berlaku dicatat sebagai penyesuaian', async () => {
    const amf = await masukSebagai(l, 'amf');
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'diajukan' } });
    expect((await minta(l, amf.kuki).post('annual/2027/cash/pull-aging')).status).toBe(409);

    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'berlaku' } });
    expect((await minta(l, amf.kuki).post('annual/2027/cash/pull-aging')).status).toBe(200);
    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: dokId, action: 'kas_tahunan.piutang_ditarik' },
      orderBy: { at: 'desc' },
    });
    expect(audit!.summary).toContain('setelah Berlaku');
  });
});
