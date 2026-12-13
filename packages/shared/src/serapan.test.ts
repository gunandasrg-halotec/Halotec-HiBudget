import { describe, expect, it } from 'vitest';
import {
  bagiPeriode,
  bulanPeriode,
  hitungSerapan,
  serapanRendah,
  warnaSerapan,
  adalahKodePeriode,
} from './serapan.js';

describe('warnaSerapan (K-23)', () => {
  it('di bawah 70% merah, 70–90% kuning, di atas 90% hijau', () => {
    expect(warnaSerapan(0.69)).toBe('merah');
    expect(warnaSerapan(0.7)).toBe('kuning');
    expect(warnaSerapan(0.9)).toBe('kuning');
    expect(warnaSerapan(0.91)).toBe('hijau');
    expect(warnaSerapan(1.3)).toBe('hijau');
  });
  it('rasio kosong tidak berwarna', () => {
    expect(warnaSerapan(null)).toBeNull();
    expect(warnaSerapan(Number.NaN)).toBeNull();
  });
});

describe('serapanRendah', () => {
  it('peringatan hanya di bawah 50%', () => {
    expect(serapanRendah(0.49)).toBe(true);
    expect(serapanRendah(0.5)).toBe(false);
    expect(serapanRendah(null)).toBe(false);
  });
});

describe('hitungSerapan (RUL-22)', () => {
  it('realisasi ÷ anggaran', () => {
    expect(hitungSerapan(45, 100)).toEqual({ rasio: 0.45, warna: 'merah', peringatan: true });
    expect(hitungSerapan(80, 100)).toEqual({ rasio: 0.8, warna: 'kuning', peringatan: false });
  });
  it('pembagi nol atau realisasi belum ada menjadi "—", bukan 0%', () => {
    expect(hitungSerapan(10, 0).rasio).toBeNull();
    expect(hitungSerapan(null, 100).rasio).toBeNull();
    expect(hitungSerapan(undefined, 100).warna).toBeNull();
  });
  it('realisasi nol terhadap anggaran positif adalah 0% merah', () => {
    expect(hitungSerapan(0, 100)).toEqual({ rasio: 0, warna: 'merah', peringatan: true });
  });
});

describe('periode (RUL-26)', () => {
  it('bulan per periode', () => {
    expect(bulanPeriode('tahun')).toHaveLength(12);
    expect(bulanPeriode('kw2')).toEqual([4, 5, 6]);
    expect(bulanPeriode('sem2')).toEqual([7, 8, 9, 10, 11, 12]);
  });
  it('realisasi hanya bulan yang tersedia', () => {
    const r = bagiPeriode('kw1', (b) => b <= 2);
    expect(r.bulan).toEqual([1, 2, 3]);
    expect(r.terealisasi).toEqual([1, 2]);
    expect(r.status).toBe('sebagian');
    expect(bagiPeriode('kw1', () => true).status).toBe('penuh');
    expect(bagiPeriode('kw4', () => false).status).toBe('kosong');
  });
  it('mengenali kode periode', () => {
    expect(adalahKodePeriode('sem1')).toBe(true);
    expect(adalahKodePeriode('x')).toBe(false);
  });
});
