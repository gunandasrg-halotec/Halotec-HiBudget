import { describe, expect, it } from 'vitest';
import { formatAngka, formatJuta, formatPersen, formatRupiah } from './uang.js';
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
