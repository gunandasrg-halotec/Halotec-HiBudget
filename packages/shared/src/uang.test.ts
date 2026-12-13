import { describe, expect, it } from 'vitest';
import {
  formatAngka,
  formatJuta,
  formatJutaRp,
  formatPersen,
  formatRupiah,
  isianJuta,
  rupiahDariJuta,
} from './uang.js';
import { cakupanMencakupAkun } from './peran.js';

describe('penyajian angka Indonesia (SRS-U06, SRS-U07)', () => {
  it('memakai titik ribuan dan koma desimal', () => {
    expect(formatAngka(1234.5)).toBe('1.234,5');
  });

  it('membulatkan rupiah penuh', () => {
    expect(formatRupiah(1234567.4)).toBe('Rp 1.234.567');
  });

  it('menampilkan juta di bawah seribu dan miliar di atasnya', () => {
    expect(formatJuta(850)).toBe('850 jt');
    expect(formatJuta(29700)).toBe('29,7 M');
  });

  it('menampilkan persen satu desimal', () => {
    expect(formatPersen(0.724)).toBe('72,4%');
  });
});

describe('cakupan pengguna terhadap lokasi akun (SRS-S05, K-30)', () => {
  it('cakupan semua unit menyentuh seluruh akun', () => {
    expect(cakupanMencakupAkun('all', 'bersama')).toBe(true);
    expect(cakupanMencakupAkun('all', 'medan')).toBe(true);
  });

  it('cakupan kantor hanya menyentuh akun kantornya', () => {
    expect(cakupanMencakupAkun('medan', 'medan')).toBe(true);
    expect(cakupanMencakupAkun('medan', 'jakarta')).toBe(false);
  });

  it('akun bersama tertutup bagi cakupan kantor', () => {
    expect(cakupanMencakupAkun('medan', 'bersama')).toBe(false);
    expect(cakupanMencakupAkun('jakarta', 'bersama')).toBe(false);
  });
});

describe('juta rupiah (SRS-U07)', () => {
  it('menampilkan rupiah sebagai juta satu desimal', () => {
    expect(formatJutaRp('416666667.00')).toBe('416,7');
    expect(formatJutaRp(1_100_000_000)).toBe('1.100,0');
    expect(formatJutaRp('-2500000')).toBe('-2,5');
  });

  it('isian juta tanpa pemisah ribuan', () => {
    expect(isianJuta('416666667.00')).toBe('416,67');
    expect(isianJuta('1100000000.00')).toBe('1100');
  });

  it('membaca isian juta menjadi rupiah penuh', () => {
    expect(rupiahDariJuta('416,7')).toBe('416700000.00');
    expect(rupiahDariJuta('416.7')).toBe('416700000.00');
    expect(rupiahDariJuta('1.100,5')).toBe('1100500000.00');
    expect(rupiahDariJuta('1100')).toBe('1100000000.00');
    expect(rupiahDariJuta('0,000001')).toBe('1.00');
    expect(rupiahDariJuta('0,123456789')).toBe('123456.79');
    expect(rupiahDariJuta('-2')).toBe('-2000000.00');
    expect(rupiahDariJuta('')).toBe('0.00');
    expect(rupiahDariJuta('abc')).toBeNull();
    expect(rupiahDariJuta('1,2,3')).toBeNull();
  });
});
