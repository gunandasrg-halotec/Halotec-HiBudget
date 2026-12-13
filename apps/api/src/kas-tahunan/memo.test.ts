import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { deretHutang, hitungMemoPiutang, pilihPiutangAwal } from './memo.js';

const d = (v: number | string) => new Prisma.Decimal(v);
const deret = (...v: number[]) => [...v, ...Array(12 - v.length).fill(0)].map(d);
const rata = (v: number) => Array.from({ length: 12 }, () => d(v));
const teks = (a: readonly Prisma.Decimal[]) => a.map((v) => v.toFixed(0));

describe('hitungMemoPiutang (RUL-11)', () => {
  it('berantai: piutang[m] = piutang[m−1] + pendapatan[m] − (B1[m] + B2[m])', () => {
    // Piutang awal 500; pendapatan 100/bulan; B1 menagih 300 Jan + 200 Feb; B2 menagih 80/bulan.
    const hasil = hitungMemoPiutang(d(500), rata(100), deret(300, 200), rata(80));
    expect(teks(hasil.slice(0, 4))).toEqual(['220', '40', '60', '80']);
    // Desember: 500 + 1200 − 500 − 960 = 240.
    expect(hasil[11]!.toFixed(0)).toBe('240');
  });

  it('negatif bila penagihan melebihi piutang awal + pendapatan', () => {
    const hasil = hitungMemoPiutang(d(100), deret(50), deret(0, 0, 400), deret());
    expect(teks(hasil.slice(0, 3))).toEqual(['150', '150', '-250']);
    expect(hasil[11]!.toFixed(0)).toBe('-250');
  });

  it('tanpa pendapatan dan penagihan: tetap sebesar piutang awal', () => {
    expect(teks(hitungMemoPiutang(d(77), deret(), deret(), deret()))).toEqual(rata(77).map(String));
  });

  it('desimal rupiah tidak dibulatkan', () => {
    const hasil = hitungMemoPiutang(d('10.25'), deret(0.5), deret(0.25), deret(0.1));
    expect(hasil[0]!.toFixed(2)).toBe('10.40');
  });
});

describe('pilihPiutangAwal', () => {
  it('Σ outstanding ar_open rujukan B1 didahulukan', () => {
    expect(pilihPiutangAwal({ outstandingB1: d(900), bawaan: d(5), jadwalB1: deret(1) })).toEqual(
      d(900),
    );
  });
  it('tanpa B1 hasil tarik: bawaan Desember tahun lalu', () => {
    expect(pilihPiutangAwal({ outstandingB1: null, bawaan: d(5), jadwalB1: deret(1, 2) })).toEqual(
      d(5),
    );
  });
  it('tanpa keduanya: Σ jadwal B1', () => {
    expect(
      pilihPiutangAwal({ outstandingB1: null, bawaan: null, jadwalB1: deret(1, 2) }).toFixed(0),
    ).toBe('3');
  });
});

describe('deretHutang', () => {
  it('hanya Desember berisi', () => {
    expect(teks(deretHutang(d(42)))).toEqual([...Array(11).fill('0'), '42']);
  });
});
