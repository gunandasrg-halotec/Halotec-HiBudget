/** US-23 — API-15 laba rugi hasil hitung (FR-07, FR-14b, RUL-01…RUL-03). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;

beforeAll(async () => {
  l = await siapkanLingkungan();
  const buat = (code: string, name: string, type: string, isGroup = false) =>
    l.prisma.akun.create({ data: { code, name, type: type as never, isGroup } }).then((a) => a.id);
  const autogate = await buat('4-10000', 'Autogate System Sales', 'revenue');
  await buat('5-30000', 'Wages and Salaries', 'cogs', true);
  const gaji = await buat('5-31100', 'BPAD Medan Salaries', 'cogs');
  const listrik = await buat('6-60101', 'Listrik Kantor', 'opex');
  const bunga = await buat('8-10000', 'Pendapatan Bunga', 'other_income');
  const adm = await buat('9-10000', 'Biaya Administrasi Bank', 'other_expense');
  const t = await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'penyusunan' } });
  const dok = await l.prisma.anggaranTahunan.create({
    data: { fiscalYearId: t.id, version: 1, status: 'draf' },
  });
  const baris = (accountId: string, month: number, amount: string, category?: string) => ({
    annualBudgetId: dok.id,
    accountId,
    month,
    amount,
    category: (category ?? null) as never,
  });
  await l.prisma.barisAnggaranTahunan.createMany({
    data: [
      baris(autogate, 1, '1000000000.00', 'contracted'),
      baris(autogate, 1, '250000000.00', 'leads'),
      baris(gaji, 1, '400000000.00'),
      baris(listrik, 1, '300000000.00'),
      baris(listrik, 2, '300000000.00'),
      baris(bunga, 1, '50000000.00'),
      baris(adm, 1, '20000000.00'),
    ],
  });
  const item = await l.prisma.itemCapex.create({
    data: { code: 'A-1', name: 'Server', assetCategory: 'Hardware' },
  });
  await l.prisma.barisCapex.create({
    data: { annualBudgetId: dok.id, capexItemId: item.id, month: 1, amount: '700000000.00' },
  });
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('API-15 laba rugi', () => {
  it('menghitung RUL-01…RUL-03 dengan susunan IS (Rp)', async () => {
    const staf = await masukSebagai(l, 'staff_mdn', 'medan');
    const res = await minta(l, staf.kuki).get('annual/2027/income-statement');
    expect(res.status).toBe(200);
    const lr = res.body;
    expect(lr.dokumen.version).toBe(1);
    // RUL-01: pendapatan dijumlah atas kategori.
    expect(lr.pendapatan.akun).toHaveLength(1);
    expect(lr.pendapatan.total.bulan[0]).toBe('1250000000.00');
    // Kelompok induk memakai nama akun COA.
    expect(lr.hpp.kelompok[0]).toMatchObject({ code: '5-30000', name: 'Wages and Salaries' });
    // RUL-02.
    expect(lr.labaKotor.bulan[0]).toBe('850000000.00');
    expect(lr.labaOperasional.bulan[0]).toBe('550000000.00');
    expect(lr.labaSebelumPajak.bulan[0]).toBe('580000000.00');
    // Februari hanya beban: laba negatif.
    expect(lr.labaSebelumPajak.bulan[1]).toBe('-300000000.00');
    expect(lr.lain.kelompok.map((k: { code: string }) => k.code)).toEqual(['8-00000', '9-00000']);
    // RUL-03: CAPEX memo, tidak mengurangi laba.
    expect(lr.capex.total).toBe('700000000.00');
    expect(lr.labaSebelumPajak.total).toBe('280000000.00');
  });

  it('tahun tanpa dokumen menjawab 404', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).get('annual/2030/income-statement');
    expect(res.status).toBe(404);
  });
});
