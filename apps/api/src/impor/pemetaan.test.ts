import { describe, expect, it } from 'vitest';
import {
  bacaCsvMentah,
  uraiBarisDenganPemetaan,
  uraiTanggalFormat,
  uraiUangFormat,
} from '../jurnal/pengurai-buku-besar.js';
import { deteksiPemetaan, periksaPemetaan } from './pemetaan.js';

describe('pemetaan kolom impor (US-64)', () => {
  it('mengenali ekspor Jurnal baku', () => {
    const { kolom, rekaman } = bacaCsvMentah(
      'Nama Akun,Tanggal,Transaksi,Nomor,Keterangan,Debit,Kredit,Saldo,Tags\n"(1-11200) Bank",05/01/2026,Expense,X,k,1.0,0.0,1.0,\n',
    );
    const peta = deteksiPemetaan(kolom, rekaman);
    expect(peta.akun).toBe('Nama Akun');
    expect(peta.kodeAkun).toBeNull();
    expect(periksaPemetaan(peta, kolom)).toEqual([]);
  });

  it('mendeteksi kode dan nama akun terpisah, pemisah titik koma, angka koma', () => {
    const { kolom, rekaman } = bacaCsvMentah(
      'Kode Akun;Nama Akun;Date;Debit;Credit\n1-11200;Bank;2026-01-05;"1.234,50";0\n',
    );
    const peta = deteksiPemetaan(kolom, rekaman);
    expect(peta).toMatchObject({
      kodeAkun: 'Kode Akun',
      namaAkun: 'Nama Akun',
      akun: null,
      tanggal: 'Date',
      kredit: 'Credit',
      formatTanggal: 'yyyy-mm-dd',
      formatAngka: 'koma',
    });
    const { baris, galat } = uraiBarisDenganPemetaan(
      'Kode Akun;Nama Akun;Date;Debit;Credit\n1-11200;Bank;2026-01-05;"1.234,50";0\n',
      peta,
    );
    expect(galat).toEqual([]);
    expect(baris[0]!.debit.toString()).toBe('1234.5');
  });

  it('melaporkan kolom wajib yang kosong dan kolom yang tidak ada', () => {
    const peta = deteksiPemetaan(['A', 'B'], []);
    const masalah = periksaPemetaan({ ...peta, debit: 'Z' }, ['A', 'B']);
    expect(masalah.join(' ')).toContain('"Z"');
    expect(masalah.join(' ')).toContain('Tanggal');
  });

  it('tanggal dan angka tidak valid ditolak', () => {
    expect(() => uraiTanggalFormat('31/02/2026', 'dd/mm/yyyy')).toThrow();
    expect(() => uraiTanggalFormat('2026-13-01', 'yyyy-mm-dd')).toThrow();
    expect(() => uraiUangFormat('abc', 'titik')).toThrow();
    expect(uraiUangFormat('', 'koma').toString()).toBe('0');
  });
});
