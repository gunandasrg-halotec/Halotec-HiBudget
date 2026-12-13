/** Uji satuan RUL-01…RUL-03 (US-23, SRS-T01). */
import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import type { JenisAkun } from '@hibudget/shared';
import { hitungLabaRugi, nolBulan, type MasukanAkun } from './hitung.js';

const D = (n: number) => new Prisma.Decimal(n);

function akun(code: string, type: JenisAkun, jan: number, induk = code): MasukanAkun {
  const bulan = nolBulan();
  bulan[0] = D(jan);
  return {
    code,
    name: `Akun ${code}`,
    type,
    induk: { code: induk, name: `Induk ${induk}` },
    bulan,
  };
}

describe('hitungLabaRugi', () => {
  const data = [
    akun('4-40000', 'revenue', 1000),
    akun('4-40100', 'revenue', 500),
    akun('5-31100', 'cogs', 400, '5-30000'),
    akun('5-31200', 'cogs', 100, '5-30000'),
    akun('6-61000', 'opex', 300, '6-60000'),
    akun('8-10000', 'other_income', 50, '8-00000'),
    akun('9-10000', 'other_expense', 20, '9-00000'),
  ];
  const capex = nolBulan();
  capex[0] = D(700);

  it('RUL-01 menjumlah seluruh akun pendapatan', () => {
    const lr = hitungLabaRugi(data, capex);
    expect(lr.pendapatan.total.bulan[0]).toBe('1500.00');
    expect(lr.pendapatan.akun.map((a) => a.code)).toEqual(['4-40000', '4-40100']);
  });

  it('RUL-02 laba kotor, operasional, dan sebelum pajak', () => {
    const lr = hitungLabaRugi(data, capex);
    expect(lr.hpp.total.bulan[0]).toBe('500.00');
    expect(lr.labaKotor.bulan[0]).toBe('1000.00');
    expect(lr.labaOperasional.bulan[0]).toBe('700.00');
    expect(lr.labaSebelumPajak.bulan[0]).toBe('730.00');
    expect(lr.labaSebelumPajak.total).toBe('730.00');
  });

  it('RUL-03 CAPEX hanya memo dan tidak mengurangi laba', () => {
    const tanpa = hitungLabaRugi(data, nolBulan());
    const dengan = hitungLabaRugi(data, capex);
    expect(dengan.capex.total).toBe('700.00');
    expect(dengan.labaSebelumPajak).toEqual(tanpa.labaSebelumPajak);
  });

  it('kelompok induk menjumlah akun anaknya, urut kode', () => {
    const lr = hitungLabaRugi(data, capex);
    expect(lr.hpp.kelompok).toHaveLength(1);
    expect(lr.hpp.kelompok[0]!.total).toBe('500.00');
    expect(lr.hpp.kelompok[0]!.akun.map((a) => a.code)).toEqual(['5-31100', '5-31200']);
  });

  it('bulan tanpa anggaran bernilai nol; laba negatif tetap negatif', () => {
    const lr = hitungLabaRugi([akun('6-61000', 'opex', 300, '6-60000')], nolBulan(), [
      { code: '8-00000', name: 'Pendapatan Lain' },
      { code: '9-00000', name: 'Beban Lain' },
    ]);
    expect(lr.labaSebelumPajak.bulan[0]).toBe('-300.00');
    expect(lr.labaSebelumPajak.bulan[11]).toBe('0.00');
    expect(lr.lain.kelompok.map((k) => k.code)).toEqual(['8-00000', '9-00000']);
    expect(lr.lain.kelompok[0]!.total).toBe('0.00');
  });
});
