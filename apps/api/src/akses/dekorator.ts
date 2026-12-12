/**
 * Dekorator penegakan hak akses (US-10, SRS-S05, SRS-S06).
 *
 * Titik akhir menyebut **kemampuan** yang dibutuhkannya, bukan peran, sehingga
 * matriks hak akses hanya ada di satu tempat (`@hibudget/shared`, SRS §6.2).
 */
import { SetMetadata } from '@nestjs/common';
import type { Kemampuan } from '@hibudget/shared';

export const KUNCI_KEMAMPUAN = 'hibudget:kemampuan';
export const KUNCI_CAKUPAN_AKUN = 'hibudget:cakupan-akun';
export const KUNCI_KEADAAN_DOKUMEN = 'hibudget:keadaan-dokumen';

/** Dari mana penjaga mengambil pengenal yang diperiksanya. */
export interface SumberNilai {
  dari: 'param' | 'body' | 'query';
  kunci: string;
}

/**
 * Titik akhir hanya terbuka bagi pemegang salah satu kemampuan ini (ERR-02).
 * Tanpa dekorator ini, titik akhir tetap tertutup oleh `PenjagaSesi` tetapi
 * terbuka bagi seluruh peran yang sudah masuk.
 */
export const Butuh = (...kemampuan: Kemampuan[]) => SetMetadata(KUNCI_KEMAMPUAN, kemampuan);

/**
 * SRS-S05 — titik akhir menyentuh satu akun; cakupan pengguna harus mencakup
 * lokasi akun itu. `sumber` menunjuk letak pengenal akunnya pada permintaan.
 */
export const ButuhCakupanAkun = (sumber: SumberNilai) => SetMetadata(KUNCI_CAKUPAN_AKUN, sumber);

/** Jenis dokumen yang keadaannya dapat diperiksa (SRS-S06). */
export type JenisDokumen = 'tahun_anggaran' | 'anggaran_tahunan';

export interface SyaratKeadaan {
  dokumen: JenisDokumen;
  sumber: SumberNilai;
  /** Keadaan yang masih mengizinkan tindakan; bawaannya keadaan yang dapat disunting. */
  keadaan?: readonly string[];
}

/**
 * SRS-S06 — tindakan hanya boleh pada keadaan dokumen tertentu (ERR-03).
 * Super User pun tidak melewati pemeriksaan ini (SRS-S08).
 */
export const ButuhKeadaan = (syarat: SyaratKeadaan) => SetMetadata(KUNCI_KEADAAN_DOKUMEN, syarat);
