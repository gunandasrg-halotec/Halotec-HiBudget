import { describe, expect, it } from 'vitest';
import {
  formatAngka,
  formatKetikUang,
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

describe('formatKetikUang (US-100)', () => {
  const f = (t: string, k = t.length, neg = false) => formatKetikUang(t, k, neg);
  it('mengetik dari kosong menambah titik ribuan sambil diketik', () => {
    expect(f('')).toEqual({ teks: '', kursor: 0 });
    expect(f('1')).toEqual({ teks: '1', kursor: 1 });
    expect(f('1234')).toEqual({ teks: '1.234', kursor: 5 });
    expect(f('1.2345')).toEqual({ teks: '12.345', kursor: 6 });
    expect(f('15000000000')).toEqual({ teks: '15.000.000.000', kursor: 14 });
  });
  it('menyisipkan angka di tengah menjaga posisi kursor', () => {
    // "1.234" lalu mengetik 9 setelah "1." → "1.9234", kursor setelah 9
    expect(f('1.9234', 3)).toEqual({ teks: '19.234', kursor: 2 });
    // menghapus titik: "1234" dengan kursor di tengah
    expect(f('1234', 2)).toEqual({ teks: '1.234', kursor: 3 });
  });
  it('menempel teks berformat atau berhuruf: hanya angka yang tersisa', () => {
    expect(f('Rp 1.234.567')).toEqual({ teks: '1.234.567', kursor: 9 });
    expect(f('abc')).toEqual({ teks: '', kursor: 0 });
    expect(f('12a3')).toEqual({ teks: '123', kursor: 3 });
  });
  it('nol: nol di depan dibuang, nol tunggal tetap', () => {
    expect(f('0')).toEqual({ teks: '0', kursor: 1 });
    expect(f('007')).toEqual({ teks: '7', kursor: 1 });
  });
  it('nilai bersen dari server tetap utuh; digit desimal dibatasi dua', () => {
    expect(f('1.500,50')).toEqual({ teks: '1.500,50', kursor: 8 });
    expect(f('1500,505')).toEqual({ teks: '1.500,50', kursor: 8 });
    expect(f(',5')).toEqual({ teks: '5', kursor: 1 });
  });
  it('tanda minus hanya bila diizinkan', () => {
    expect(f('-1234')).toEqual({ teks: '1.234', kursor: 5 });
    expect(f('-1234', 5, true)).toEqual({ teks: '-1.234', kursor: 6 });
    expect(f('12-3', 4, true)).toEqual({ teks: '123', kursor: 3 });
  });
  it('hasilnya dibaca kembali tanpa mengubah angka', () => {
    for (const n of ['0', '7', '1234', '15000000000', '999999999999']) {
      expect(rupiahDariIsian(f(n).teks)).toBe(`${n}.00`);
    }
  });
});
