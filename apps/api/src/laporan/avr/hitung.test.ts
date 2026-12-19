import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import type { AkunBulan } from '../data-laporan.service.js';
import { hitungAvr } from './hitung.js';

const d = (n: number) => new Prisma.Decimal(n);
function akun(
  code: string,
  type: AkunBulan['type'],
  nilai: Record<number, number>,
  kelompok: string | null = null,
): AkunBulan {
  const bulan = Array.from({ length: 12 }, (_, i) => d(nilai[i + 1] ?? 0));
  return {
    id: code,
    code,
    name: `Akun ${code}`,
    type,
    induk: { code: `${code[0]}-00000`, name: `Induk ${code[0]}` },
    kelompok: kelompok ? { code: kelompok, name: kelompok } : null,
    bulan,
  };
}

const anggaran = [
  akun('4-10000', 'revenue', { 1: 100, 2: 100, 3: 100 }),
  akun('5-10100', 'cogs', { 1: 30, 2: 30, 3: 30 }, 'Purchasing'),
  akun('5-10200', 'cogs', { 1: 10, 2: 10, 3: 10 }, 'Purchasing'),
  akun('6-10000', 'opex', { 1: 20, 2: 20, 3: 20 }, 'Marketing'),
];
const realisasi = [
  akun('4-10000', 'revenue', { 1: 120, 2: 90 }),
  akun('5-10100', 'cogs', { 1: 25, 2: 35 }, 'Purchasing'),
  akun('6-10000', 'opex', { 1: 10, 2: 10 }, 'Marketing'),
];

describe('hitungAvr', () => {
  const r = hitungAvr({
    anggaran,
    realisasi,
    bulan: [1, 2, 3],
    terealisasi: [1, 2],
    target: d(1000),
    terealisasiYtd: [1, 2],
  });

  it('anggaran seluruh rentang, realisasi hanya bulan terealisasi (RUL-26)', () => {
    expect(r.pendapatan.total.anggaran).toBe('300.00');
    expect(r.pendapatan.total.realisasi).toBe('210.00');
  });

  it('penjualan tanpa serapan per baris; serapan tahunan = realisasi year-to-date ÷ target (US-88 B)', () => {
    expect(r.pendapatan.total.serapan).toBeNull();
    expect(r.pendapatan.total.warna).toBeNull();
    expect(r.pendapatan.akun[0]!.serapan).toBeNull();
    expect(r.serapanPenjualan.target).toBe('1000.00');
    expect(r.serapanPenjualan.realisasiYtd).toBe('210.00');
    expect(r.serapanPenjualan.rasio).toBeCloseTo(0.21);
    expect(r.serapanPenjualan.warna).toBe('merah');
    expect(r.serapanPenjualan.peringatan).toBe(true);
  });

  it('target kosong: serapan tahunan "—"', () => {
    const k = hitungAvr({
      anggaran,
      realisasi,
      bulan: [1, 2, 3],
      terealisasi: [1, 2],
      target: null,
      terealisasiYtd: [1, 2],
    });
    expect(k.serapanPenjualan.rasio).toBeNull();
    expect(k.serapanPenjualan.target).toBeNull();
    expect(k.serapanPenjualan.realisasiYtd).toBe('210.00');
  });

  it('varians pendapatan = realisasi − anggaran; biaya = anggaran − realisasi (RUL-23)', () => {
    expect(r.pendapatan.total.varians).toBe('-90.00');
    expect(r.hpp.total.anggaran).toBe('120.00');
    expect(r.hpp.total.realisasi).toBe('60.00');
    expect(r.hpp.total.varians).toBe('60.00');
  });

  it('mengelompokkan akun per kelompok dan menjumlah', () => {
    expect(r.hpp.kelompok).toHaveLength(1);
    const k = r.hpp.kelompok[0]!;
    expect(k.nama).toBe('Purchasing');
    expect(k.akun.map((a) => a.kode)).toEqual(['5-10100', '5-10200']);
    expect(k.anggaran).toBe('120.00');
    // Akun tanpa realisasi tetap 0 saat rentang terealisasi sebagian.
    expect(k.akun[1]!.realisasi).toBe('0.00');
    expect(k.akun[1]!.serapan).toBe(0);
    expect(k.akun[1]!.peringatan).toBe(true);
  });

  it('laba operasional = pendapatan − HPP − beban operasional (RUL-24)', () => {
    expect(r.labaOperasional.anggaran).toBe('120.00');
    expect(r.labaOperasional.realisasi).toBe('130.00');
    expect(r.labaOperasional.varians).toBe('10.00');
  });

  it('tanpa bulan terealisasi: realisasi, varians, serapan "—"', () => {
    const k = hitungAvr({
      anggaran,
      realisasi: [],
      bulan: [1, 2, 3],
      terealisasi: [],
      target: d(1000),
      terealisasiYtd: [],
    });
    expect(k.pendapatan.total.realisasi).toBeNull();
    expect(k.pendapatan.total.varians).toBeNull();
    expect(k.pendapatan.total.serapan).toBeNull();
    expect(k.serapanPenjualan.rasio).toBeNull();
    expect(k.serapanPenjualan.realisasiYtd).toBeNull();
    expect(k.labaOperasional.realisasi).toBeNull();
    expect(k.labaOperasional.anggaran).toBe('120.00');
  });

  it('anggaran nol: serapan "—", bukan 0%', () => {
    const k = hitungAvr({
      anggaran: [],
      realisasi: [akun('6-20000', 'opex', { 1: 5 })],
      bulan: [1],
      terealisasi: [1],
      target: null,
      terealisasiYtd: [1],
    });
    expect(k.opex.total.serapan).toBeNull();
    expect(k.opex.total.realisasi).toBe('5.00');
  });
});
