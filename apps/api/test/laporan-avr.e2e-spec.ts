/** US-57 — API-28 Anggaran vs Realisasi (FR-38, FR-54, RUL-22…RUL-26). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
let tahunId: string;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string, groupCode?: string) =>
    l.prisma.akun
      .create({ data: { code, name, type: type as never, groupCode } })
      .then((a) => a.id);
  await l.prisma.kelompokAkun.create({ data: { code: 'PURCH', name: 'Purchasing', sort: 1 } });
  const jual = await buat('4-10000', 'Autogate System Sales', 'revenue');
  const beli = await buat('5-10100', 'Pembelian Barang', 'cogs', 'PURCH');
  const listrik = await buat('6-60101', 'Listrik Kantor', 'opex');
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  tahunId = t.id;
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t.id, version: 1, status: 'draf', salesTarget: 6000 },
  });
  const b = (accountId: string, month: number, amount: string, category?: string) => ({
    annualBudgetId: dok.id,
    accountId,
    month,
    amount,
    category: (category ?? null) as never,
  });
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [1, 2, 3].flatMap((m) => [
      b(jual, m, '1000.00', 'contracted'),
      b(beli, m, '300.00'),
      b(listrik, m, '100.00'),
    ]),
  });
  const run = await l.prisma.sinkronisasiRun.create({
    data: { source: 'mcp', status: 'selesai', trigger: 'manual' },
  });
  const r = (accountId: string, month: number, amount: string) => ({
    fiscalYearId: t.id,
    accountId,
    month,
    amount,
    source: 'mcp' as never,
    syncRunId: run.id,
  });
  await l.prisma.realisasiAkunBulan.createMany({
    data: [
      r(jual, 1, '1200.00'),
      r(jual, 2, '800.00'),
      r(beli, 1, '250.00'),
      r(beli, 2, '350.00'),
      r(listrik, 1, '90.00'),
      r(listrik, 2, '90.00'),
    ],
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-28 anggaran vs realisasi', () => {
  it('gerbang tertutup (tahun masih penyusunan): realisasi "—" beserta sebab', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    const res = await minta(l, gaf.kuki).get('reports/budget-vs-actual?year=2027&from=1&to=3');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('kosong');
    expect(res.body.sebab).toMatch(/setelah Berlaku/);
    expect(res.body.pendapatan.total.anggaran).toBe('3000.00');
    expect(res.body.pendapatan.total.realisasi).toBeNull();
    expect(res.body.labaOperasional.realisasi).toBeNull();
  });

  it('tahun Berlaku: realisasi bulan yang ada, serapan terhadap anggaran penuh', async () => {
    await l.prisma.tahunAnggaran.update({ where: { id: tahunId }, data: { status: 'berlaku' } });
    await l.prisma.anggaranTahunan.updateMany({
      where: { fiscalYearId: tahunId },
      data: { status: 'berlaku' },
    });
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('reports/budget-vs-actual?year=2027&from=1&to=3');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('sebagian');
    expect(res.body.bulanTerealisasi).toEqual([1, 2]);
    const p = res.body.pendapatan.total;
    expect(p.anggaran).toBe('3000.00');
    expect(p.realisasi).toBe('2000.00');
    expect(p.varians).toBe('-1000.00');
    // Penjualan tanpa serapan per baris; serapan tahunan = YTD 2000 ÷ target 6000 (US-88 B).
    expect(p.serapan).toBeNull();
    expect(res.body.serapanPenjualan).toMatchObject({
      target: '6000.00',
      realisasiYtd: '2000.00',
      warna: 'merah',
    });
    expect(res.body.serapanPenjualan.rasio).toBeCloseTo(1 / 3);
    expect(res.body.hpp.kelompok[0]).toMatchObject({ nama: 'Purchasing', realisasi: '600.00' });
    expect(res.body.hpp.total.varians).toBe('300.00');
    // laba = pendapatan − HPP − operasional.
    expect(res.body.labaOperasional.anggaran).toBe('1800.00');
    expect(res.body.labaOperasional.realisasi).toBe('1220.00');
    // rentang hanya Januari: penuh.
    const jan = await minta(l, amf.kuki).get('reports/budget-vs-actual?year=2027&from=1&to=1');
    expect(jan.body.status).toBe('penuh');
    expect(jan.body.sebab).toBeNull();
    expect(jan.body.pendapatan.total.serapan).toBeNull();
    expect(jan.body.serapanPenjualan.rasio).toBeCloseTo(1200 / 6000);
  });

  it('rentang tidak sah menjawab 400; staf lapangan ditolak 403', async () => {
    const gaf = await masukSebagai(l, 'gaf');
    expect(
      (await minta(l, gaf.kuki).get('reports/budget-vs-actual?year=2027&from=5&to=2')).status,
    ).toBe(400);
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    expect((await minta(l, staf.kuki).get('reports/budget-vs-actual?year=2027')).status).toBe(403);
  });
});
