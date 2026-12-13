/** US-35 — kerangka anggaran kas tahunan (API-18, API-19, ENT-17, ENT-18, RUL-07…RUL-10). */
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
let idD4: string;
let idD2: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const t27 = await l.prisma.tahunAnggaran.create({
    data: { year: 2027, status: 'penyusunan', openingCash: '1000000000' },
  });
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t27.id, version: 1, status: 'draf' },
  });
  dokId = dok.id;
  const b1 = await l.prisma.barisKasTahunan.create({
    data: { annualBudgetId: dokId, section: 'B1', source: 'jurnal', label: 'PT Pelanggan A' },
  });
  idB1 = b1.id;
  const d4 = await l.prisma.barisKasTahunan.create({
    data: { annualBudgetId: dokId, section: 'D4', source: 'manual', label: 'Setoran PPN masa' },
  });
  idD4 = d4.id;
  // Baris D2 tidak pernah disimpan oleh aplikasi; dipakai untuk menguji penolakan API-19.
  const d2 = await l.prisma.barisKasTahunan.create({
    data: { annualBudgetId: dokId, section: 'D2', source: 'anggaran', label: 'Tidak sah' },
  });
  idD2 = d2.id;
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-18 GET /annual/:year/cash (US-35)', () => {
  it('memuat bagian B1…D4 berurutan, saldo awal dari tahun anggaran, dan sumber baris', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).get('annual/2027/cash');
    expect(res.status).toBe(200);
    expect(res.body.bagian.map((b: { kode: string }) => b.kode)).toEqual([
      'B1',
      'B2',
      'B3',
      'D1',
      'D2',
      'D3',
      'D4',
    ]);
    expect(res.body.saldoAwalTahun.nilai).toBe('1000000000.00');
    expect(res.body.bolehIsi).toBe(false);
    const b1 = res.body.bagian[0];
    expect(b1).toMatchObject({ sumber: 'jurnal' });
    expect(b1.label).toContain('sebelum 2027');
    expect(b1.baris[0]).toMatchObject({ id: idB1, sumber: 'jurnal', dapatDiisi: true });
    expect(res.body.saldoAkhir).toEqual(Array(12).fill('1000000000.00'));
  });

  it('staf hanya melihat; AMF mendapat bolehIsi', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('annual/2027/cash');
    expect(res.body.bolehIsi).toBe(true);
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    expect((await minta(l, staf.kuki).get('annual/2027/cash')).status).toBe(200);
  });

  it('tahun yang tidak ada → 404', async () => {
    const amf = await masukSebagai(l, 'amf');
    expect((await minta(l, amf.kuki).get('annual/2031/cash')).status).toBe(404);
  });
});

describe('API-19 PATCH /annual/:year/cash/lines (US-35)', () => {
  it('AMF mengisi jadwal; saldo berantai mengikuti (RUL-07, RUL-10) dan tercatat di audit', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/cash/lines', {
      perubahan: [
        { lineId: idB1, month: 1, amount: '300000000' },
        { lineId: idB1, month: 2, amount: '100000000' },
        { lineId: idD4, month: 1, amount: '50000000' },
        { lineId: idD4, month: 3, amount: '2000000000' },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ diubah: 4 });

    const kas = (await minta(l, amf.kuki).get('annual/2027/cash')).body;
    expect(kas.penerimaan.bulan.slice(0, 3)).toEqual(['300000000.00', '100000000.00', '0.00']);
    expect(kas.pengeluaran.bulan.slice(0, 3)).toEqual(['50000000.00', '0.00', '2000000000.00']);
    expect(kas.saldoAwal.slice(0, 4)).toEqual([
      '1000000000.00',
      '1250000000.00',
      '1350000000.00',
      '-650000000.00',
    ]);
    expect(kas.saldoAkhir[11]).toBe('-650000000.00');
    expect(kas.tersedia[1]).toBe('1350000000.00');
    expect(kas.surplus.total).toBe('-1650000000.00');
    expect(kas.saldoTerendah).toEqual({ bulan: 3, nilai: '-650000000.00' });

    const audit = await l.prisma.logAudit.findMany({
      where: { entityId: dokId, action: 'kas_tahunan.jadwal_diubah' },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]!.summary).toContain('4 sel');
  });

  it('nilai sama tidak dihitung sebagai perubahan', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).patch('annual/2027/cash/lines', {
      perubahan: [{ lineId: idB1, month: 1, amount: '300000000.00' }],
    });
    expect(res.body).toEqual({ diubah: 0 });
  });

  it('menolak nilai negatif, baris hasil hitung, dan baris tak dikenal', async () => {
    const amf = await masukSebagai(l, 'amf');
    const m = minta(l, amf.kuki);
    expect(
      (
        await m.patch('annual/2027/cash/lines', {
          perubahan: [{ lineId: idB1, month: 1, amount: '-1' }],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await m.patch('annual/2027/cash/lines', {
          perubahan: [{ lineId: idD2, month: 1, amount: '1' }],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await m.patch('annual/2027/cash/lines', {
          perubahan: [{ lineId: '00000000-0000-4000-8000-000000000000', month: 1, amount: '1' }],
        })
      ).status,
    ).toBe(404);
  });

  it('hanya AMF (dan Super User): GAF dan staf ditolak 403', async () => {
    for (const [peran, cakupan] of [
      ['gaf', 'all'],
      ['staff_mdn', 'medan'],
    ] as const) {
      const u = await masukSebagai(l, peran, cakupan);
      const res = await minta(l, u.kuki).patch('annual/2027/cash/lines', {
        perubahan: [{ lineId: idB1, month: 1, amount: '1' }],
      });
      expect(res.status).toBe(403);
    }
  });

  it('dokumen diajukan atau ditutup menolak penyuntingan (ERR-03, 409)', async () => {
    const amf = await masukSebagai(l, 'amf');
    for (const status of ['diajukan', 'ditutup'] as const) {
      await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status } });
      const res = await minta(l, amf.kuki).patch('annual/2027/cash/lines', {
        perubahan: [{ lineId: idB1, month: 5, amount: '1' }],
      });
      expect(res.status).toBe(409);
      expect((await minta(l, amf.kuki).get('annual/2027/cash')).body.bolehIsi).toBe(false);
    }
    await l.prisma.anggaranTahunan.update({ where: { id: dokId }, data: { status: 'berlaku' } });
    const res = await minta(l, amf.kuki).patch('annual/2027/cash/lines', {
      perubahan: [{ lineId: idB1, month: 5, amount: '1' }],
    });
    expect(res.status).toBe(200);
    const audit = await l.prisma.logAudit.findFirst({
      where: { entityId: dokId, action: 'kas_tahunan.jadwal_diubah' },
      orderBy: { at: 'desc' },
    });
    expect(audit!.summary).toContain('setelah Berlaku');
  });
});
