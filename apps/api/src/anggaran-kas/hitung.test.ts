import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { hitungSaldoBulan, jumlahMinggu, jumlahPerMinggu } from './hitung.js';

const d = (...n: number[]) => n.map((x) => new Prisma.Decimal(x));

describe('RUL-15 saldo mingguan berantai', () => {
  it('saldo akhir minggu menjadi saldo awal minggu berikutnya', () => {
    const h = hitungSaldoBulan(
      new Prisma.Decimal(100),
      [d(10, 0, 5, 0), d(0, 20, 0, 0)],
      [d(30, 10, 10, 10)],
    );
    expect(h.minggu.map((m) => m.awal.toNumber())).toEqual([100, 80, 90, 85]);
    expect(h.minggu.map((m) => m.tersedia.toNumber())).toEqual([110, 100, 95, 85]);
    expect(h.minggu.map((m) => m.akhir.toNumber())).toEqual([80, 90, 85, 75]);
  });

  it('RUL-16 saldo akhir bulan = saldo akhir minggu 4 (BR-06)', () => {
    const h = hitungSaldoBulan(
      new Prisma.Decimal(850),
      [d(100, 100, 100, 100)],
      [d(50, 50, 50, 50)],
    );
    expect(h.akhirBulan.toNumber()).toBe(850 + 400 - 200);
  });

  it('tanpa baris, saldo tidak berubah dan dapat negatif bila pengeluaran melebihi kas', () => {
    expect(hitungSaldoBulan(new Prisma.Decimal(5), [], []).akhirBulan.toNumber()).toBe(5);
    expect(
      hitungSaldoBulan(new Prisma.Decimal(5), [], [d(10, 0, 0, 0)]).minggu[0]!.akhir.toNumber(),
    ).toBe(-5);
  });

  it('total bulan = jumlah empat minggu (K-11)', () => {
    expect(jumlahMinggu(d(1, 2, 3, 4)).toNumber()).toBe(10);
    expect(jumlahPerMinggu([d(1, 2, 3, 4), d(4, 3, 2, 1)]).map((x) => x.toNumber())).toEqual([
      5, 5, 5, 5,
    ]);
  });
});
