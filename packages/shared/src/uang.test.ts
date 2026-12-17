import { describe, expect, it } from 'vitest';
import {
  formatAngka,
  formatPersen,
  formatRupiah,
  formatUang,
  isianRupiah,
  rupiahDariIsian,
} from './uang.js';
import { cakupanMencakupAkun } from './peran.js';

describe('penyajian angka Indonesia (SRS-U06, SRS-U07)', () => {
  it('memakai titik ribuan dan koma desimal', () => {
    expect(formatAngka(1234.5)).toBe('1.234,5');
  });

  it('menampilkan rupiah utuh dengan titik ribuan', () => {
    expect(formatRupiah(1234567)).toBe('Rp 1.234.567');
    expect(formatRupiah('1234567.00')).toBe('Rp 1.234.567');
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

describe('rupiah utuh (K-50, SRS-U07)', () => {
  it('menampilkan uang utuh tanpa singkatan juta atau miliar', () => {
    expect(formatUang('29700800000.00')).toBe('29.700.800.000');
    expect(formatUang('416666667.00')).toBe('416.666.667');
    expect(formatUang(1_100_000_000)).toBe('1.100.000.000');
    expect(formatUang('12345678901234.00')).toBe('12.345.678.901.234');
    expect(formatUang('0')).toBe('0');
    expect(formatUang('999')).toBe('999');
  });

  it('menampilkan sen hanya bila bukan nol', () => {
    expect(formatUang('1500.50')).toBe('1.500,50');
    expect(formatUang('1500.05')).toBe('1.500,05');
    expect(formatUang('1500.00')).toBe('1.500');
    expect(formatUang(-2500)).toBe('-2.500');
    expect(formatUang('-0.00')).toBe('0');
    expect(formatUang('-1234567.5')).toBe('-1.234.567,50');
  });

  it('tidak kehilangan ketelitian pada nilai besar', () => {
    expect(formatUang('99999999999999.99')).toBe('99.999.999.999.999,99');
  });

  it('isian berupa rupiah utuh dengan titik ribuan', () => {
    expect(isianRupiah('416666667.00')).toBe('416.666.667');
    expect(isianRupiah('0.00')).toBe('0');
  });

  it('membaca isian rupiah penuh', () => {
    expect(rupiahDariIsian('29.700.800.000')).toBe('29700800000.00');
    expect(rupiahDariIsian('29700800000')).toBe('29700800000.00');
    expect(rupiahDariIsian('Rp 1.500')).toBe('1500.00');
    expect(rupiahDariIsian('1.234,5')).toBe('1234.50');
    expect(rupiahDariIsian('1234.5')).toBe('1234.50');
    expect(rupiahDariIsian('1.234')).toBe('1234.00');
    expect(rupiahDariIsian('1234,567')).toBe('1234.57');
    expect(rupiahDariIsian('-2.500')).toBe('-2500.00');
    expect(rupiahDariIsian('-0')).toBe('0.00');
    expect(rupiahDariIsian('')).toBe('0.00');
    expect(rupiahDariIsian('abc')).toBeNull();
    expect(rupiahDariIsian('1,2,3')).toBeNull();
  });

  it('isian bolak-balik tetap sama', () => {
    for (const v of ['0.00', '1500.00', '29700800000.00', '1234.50', '-75000.00']) {
      expect(rupiahDariIsian(isianRupiah(v))).toBe(v);
    }
  });
});
