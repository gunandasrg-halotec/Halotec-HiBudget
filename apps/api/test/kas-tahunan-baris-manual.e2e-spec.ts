/**
 * US-38 — baris manual B3 (penerimaan lain) dan D4 (pajak & setoran lain), serta bunga bank B3
 * dari anggaran tahunan (FR-14e bag. 3, FR-14f bag. 4, RUL-08, RUL-09, ENT-17, ENT-18).
 */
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
let idB1: string;
let idD4Jurnal: string;

interface Baris {
  id: string | null;
  label: string;
  sumber: string;
  dapatDiisi: boolean;
  dapatDihapus: boolean;
  bulan: string[];
  total: string;
}
interface Bagian {
  kode: string;
  baris: Baris[];
  bulan: string[];
  total: string;
}

const bagian = (kas: { bagian: Bagian[] }, kode: string) =>
  kas.bagian.find((b) => b.kode === kode)!;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t27 = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: '1000000000' },
  });
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
  });
  dokId = dok.id;
  const akun = (code: string, name: string, type: string) =>
    l.prisma.akun.create({ data: { code, name, type: type as never } }).then((a) => a.id);
  const bunga = await akun('8-10000', 'Interest Income', 'other_income');
  const bunga2 = await akun('8-11000', 'Bunga Deposito', 'other_income');
  const lain = await akun('8-20000', 'Pendapatan Lain', 'other_income');
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [
      { annualBudgetId: dokId, accountId: bunga, month: 1, amount: '11000000' },
      { annualBudgetId: dokId, accountId: bunga, month: 2, amount: '12000000' },
      { annualBudgetId: dokId, accountId: bunga2, month: 2, amount: '3000000' },
      // Bukan pendapatan bunga (8-2…): tidak masuk B3.
      { annualBudgetId: dokId, accountId: lain, month: 1, amount: '99000000' },
    ],
  });
  idB1 = (
    await l.prisma.barisKasTahunan.create({
      data: { annualBudgetId: dokId, section: 'B1', source: 'manual', label: 'B1 manual' },
    })
  ).id;
  // Baris D4 bersumber jurnal tidak boleh dihapus lewat titik akhir ini.
  idD4Jurnal = (
    await l.prisma.barisKasTahunan.create({
      data: { annualBudgetId: dokId, section: 'D4', source: 'jurnal', label: 'D4 jurnal' },
    })
  ).id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('B3 bunga bank dari anggaran tahunan (RUL-08)', () => {
  it('baris hasil hitung Σ akun 8-1… pada dokumen; masuk total penerimaan', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const kas = (await minta(l, gaf.kuki).get('annual/2027/cash')).body;
    const b3 = bagian(kas, 'B3');
    expect(b3.baris[0]).toMatchObject({
      id: null,
      label: 'Bunga bank (8-10000)',
      sumber: 'anggaran',
      keterangan: 'Anggaran tahunan',
      dapatDiisi: false,
      dapatDihapus: false,
      total: '26000000.00',
    });
    expect(b3.baris[0]!.bulan.slice(0, 3)).toEqual(['11000000.00', '15000000.00', '0.00']);
    expect(b3.total).toBe('26000000.00');
    expect(kas.penerimaan.total).toBe('26000000.00');
    expect(kas.saldoAkhir[11]).toBe('1026000000.00');
  });

  it('tahun tanpa baris bunga tetap menampilkan baris bernilai nol', async () => {
    const t = await l.prisma.tahunAnggaran.create({ data: { year: 2028, status: 'penyusunan' } });
    await l.prisma.anggaranTahunan.create({
      data: { fiscalYearId: t.id, version: 1, status: 'draf' },
    });
    const gaf = await masukSebagai(l, 'gaf');
    const b3 = bagian((await minta(l, gaf.kuki).get('annual/2028/cash')).body, 'B3');
    expect(b3.baris).toHaveLength(1);
    expect(b3.baris[0]).toMatchObject({ id: null, total: '0.00' });
  });
});

describe('POST/DELETE /annual/:year/cash/lines (US-38)', () => {
  let idB3: string;
  let idD4a: string;
  let idD4b: string;

  it('AMF menambah baris B3 dan D4; urutan berikutnya; tercatat di audit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const r1 = await m.post('annual/2027/cash/lines', {
      section: 'B3',
      label: '  Penjualan aset bekas  ',
    });
    expect(r1.status).toBe(201);
    expect(r1.body).toMatchObject({
      label: 'Penjualan aset bekas',
      sumber: 'manual',
      keterangan: 'Manual',
      dapatDiisi: true,
      dapatDihapus: true,
      total: '0.00',
    });
    expect(r1.body.bulan).toEqual(Array(12).fill('0.00'));
    idB3 = r1.body.id;

    idD4a = (await m.post('annual/2027/cash/lines', { section: 'D4', label: 'Setoran PPh Badan' }))
      .body.id;
    idD4b = (await m.post('annual/2027/cash/lines', { section: 'D4', label: 'Setoran PPN' })).body
      .id;
    const urut = await l.prisma.barisKasTahunan.findMany({
      where: { id: { in: [idD4a, idD4b] } },
      orderBy: { sort: 'asc' },
    });
    expect(urut.map((b) => b.id)).toEqual([idD4a, idD4b]);
    expect(urut[0]!.sort).toBeLessThan(urut[1]!.sort);
    expect(urut[0]!.createdBy).toBe(amf.id);

    const kas = (await m.get('annual/2027/cash')).body;
    expect(bagian(kas, 'B3').baris.map((b: Baris) => b.label)).toEqual([
      'Bunga bank (8-10000)',
      'Penjualan aset bekas',
    ]);
    const d4 = bagian(kas, 'D4').baris.filter((b: Baris) => b.dapatDihapus);
    expect(d4.map((b: Baris) => b.label)).toEqual(['Setoran PPh Badan', 'Setoran PPN']);

    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: idB3, action: 'kas_tahunan.baris_ditambah' },
    });
    expect(audit).toMatchObject({ entity: 'annual_cash_line', actorUserId: amf.id });
    expect(audit!.summary).toContain('2027 v1');
    expect(audit!.summary).toContain('B3');
    expect(audit!.summary).toContain('Penjualan aset bekas');
  });

  it('jadwal diisi lewat API-19 mengubah total penerimaan dan pengeluaran', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const res = await m.patch('annual/2027/cash/lines', {
      perubahan: [
        { lineId: idB3, month: 3, amount: '40000000' },
        { lineId: idD4a, month: 4, amount: '25000000' },
        { lineId: idD4a, month: 5, amount: '5000000' },
      ],
    });
    expect(res.body).toEqual({ diubah: 3 });
    const kas = (await m.get('annual/2027/cash')).body;
    expect(bagian(kas, 'B3').total).toBe('66000000.00');
    expect(kas.penerimaan.total).toBe('66000000.00');
    expect(bagian(kas, 'D4').total).toBe('30000000.00');
    expect(kas.pengeluaran.total).toBe('30000000.00');
    expect(kas.saldoAkhir[11]).toBe('1036000000.00');
  });

  it('menolak isian tidak sah (400)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    for (const isi of [
      { section: 'D2', label: 'Tidak boleh' },
      { section: 'B1', label: 'Tidak boleh' },
      { section: 'D4', label: '   ' },
      { section: 'D4' },
    ]) {
      expect((await m.post('annual/2027/cash/lines', isi)).status).toBe(400);
    }
  });

  it('menolak menghapus baris non-manual, bagian lain, dan baris tak dikenal', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    expect((await m.delete(`annual/2027/cash/lines/${idD4Jurnal}`)).status).toBe(400);
    expect((await m.delete(`annual/2027/cash/lines/${idB1}`)).status).toBe(400);
    expect(
      (await m.delete('annual/2027/cash/lines/00000000-0000-4000-8000-000000000000')).status,
    ).toBe(404);
    expect((await m.delete('annual/2027/cash/lines/bukan-uuid')).status).toBe(400);
    // Baris milik dokumen tahun lain tidak ditemukan pada tahun ini.
    const lain = await m.post('annual/2028/cash/lines', { section: 'D4', label: 'Milik 2028' });
    expect((await m.delete(`annual/2027/cash/lines/${lain.body.id}`)).status).toBe(404);
  });

  it('GAF dan staf ditolak 403', async () => {
    for (const [peran, cakupan] of [
      ['gaf', 'all'],
      ['staff_mdn', 'medan'],
    ] as const) {
      const u = await masukSebagai(l, peran, cakupan);
      const m = minta(l, u.kuki);
      expect((await m.post('annual/2027/cash/lines', { section: 'D4', label: 'x' })).status).toBe(
        403,
      );
      expect((await m.delete(`annual/2027/cash/lines/${idD4b}`)).status).toBe(403);
    }
  });

  it('dokumen diajukan atau ditutup menolak tambah/hapus (ERR-03, 409)', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    for (const status of ['diajukan', 'ditutup'] as const) {
      await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status } });
      expect((await m.post('annual/2027/cash/lines', { section: 'B3', label: 'x' })).status).toBe(
        409,
      );
      expect((await m.delete(`annual/2027/cash/lines/${idD4b}`)).status).toBe(409);
    }
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'draf' } });
  });

  it('AMF menghapus baris D4 beserta jadwalnya; total turun; tercatat di audit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const res = await m.delete(`annual/2027/cash/lines/${idD4a}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ dihapus: idD4a });
    expect(await l.prisma.nilaiKasTahunan.count({ where: { annualCashLineId: idD4a } })).toBe(0);

    const kas = (await m.get('annual/2027/cash')).body;
    expect(bagian(kas, 'D4').total).toBe('0.00');
    expect(kas.pengeluaran.total).toBe('0.00');
    expect(bagian(kas, 'D4').baris.some((b: Baris) => b.id === idD4a)).toBe(false);

    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: idD4a, action: 'kas_tahunan.baris_dihapus' },
    });
    expect(audit).toMatchObject({ entity: 'annual_cash_line' });
    expect(audit!.summary).toContain('2027 v1');
    expect(audit!.summary).toContain('D4');
    expect(audit!.summary).toContain('Setoran PPh Badan');
    expect(audit!.summary).toContain('30.000.000');
    expect(audit!.before).toMatchObject({ total: '30000000.00' });
  });

  it('setelah Berlaku: tambah dan hapus diizinkan dengan tanda penyesuaian (K-24)', async () => {
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'berlaku' } });
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    const r = await m.post('annual/2027/cash/lines', { section: 'B3', label: 'Pinjaman bank' });
    expect(r.status).toBe(201);
    expect((await m.delete(`annual/2027/cash/lines/${idB3}`)).status).toBe(200);
    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: { in: [r.body.id, idB3] }, action: { startsWith: 'kas_tahunan.baris_' } },
    });
    const berlaku = audit.filter((a) => a.summary.includes('setelah Berlaku'));
    expect(berlaku).toHaveLength(2);
  });
});
