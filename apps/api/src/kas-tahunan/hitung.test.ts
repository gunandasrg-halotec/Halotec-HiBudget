import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { hitungKasTahunan, nolBulan } from './hitung.js';

const d = (v: number | string) => new Prisma.Decimal(v);
const deret = (...v: number[]) => [...v, ...Array(12 - v.length).fill(0)].map(d);
const teks = (a: Prisma.Decimal[]) => a.map((v) => v.toFixed(0));

describe('hitungKasTahunan (RUL-07…RUL-10)', () => {
  it('tanpa baris: saldo tetap sama dengan saldo awal tahun', () => {
    const h = hitungKasTahunan(d(500), {});
    expect(teks(h.saldoAwal)).toEqual(Array(12).fill('500'));
    expect(teks(h.saldoAkhir)).toEqual(Array(12).fill('500'));
    expect(h.bulanTerendah).toBe(1);
  });

  it('saldo berantai: saldo awal bulan m = saldo akhir bulan m−1 (RUL-07, RUL-10)', () => {
    const h = hitungKasTahunan(d(1000), {
      B1: deret(100, 50),
      B2: deret(0, 200, 300),
      B3: deret(10),
      D1: deret(400),
      D2: deret(100, 100, 100),
      D3: deret(0, 500),
      D4: deret(0, 0, 50),
    });
    expect(teks(h.penerimaan).slice(0, 3)).toEqual(['110', '250', '300']);
    expect(teks(h.pengeluaran).slice(0, 3)).toEqual(['500', '600', '150']);
    expect(teks(h.saldoAwal).slice(0, 4)).toEqual(['1000', '610', '260', '410']);
    expect(teks(h.saldoAkhir).slice(0, 3)).toEqual(['610', '260', '410']);
    expect(teks(h.tersedia).slice(0, 2)).toEqual(['1110', '860']);
    expect(teks(h.surplus).slice(0, 3)).toEqual(['-390', '-350', '150']);
    for (let m = 1; m < 12; m++) expect(h.saldoAwal[m]!.equals(h.saldoAkhir[m - 1]!)).toBe(true);
    expect(h.bulanTerendah).toBe(2);
  });

  it('saldo dapat negatif dan desimal tidak bergeser', () => {
    const h = hitungKasTahunan(d('0.10'), { D4: [d('0.20'), ...nolBulan().slice(1)] });
    expect(h.saldoAkhir[0]!.toFixed(2)).toBe('-0.10');
    expect(h.saldoAkhir[11]!.toFixed(2)).toBe('-0.10');
  });
});
