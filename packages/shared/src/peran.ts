// Peran dan cakupan pengguna — ENT-02, ENT-01 (K-08, K-22, K-30, K-31).
import { z } from 'zod';

/** Tujuh kode peran (ENT-02). `dir` berperan Super User (K-31). */
export const KODE_PERAN = ['dir', 'gaf', 'amf', 'ama', 'staff_mdn', 'staff_jkt', 'admin'] as const;

export const skemaKodePeran = z.enum(KODE_PERAN);
export type KodePeran = z.infer<typeof skemaKodePeran>;

/** Nama peran sebagaimana tampil di antarmuka (mockup v1.0). */
export const NAMA_PERAN: Record<KodePeran, string> = {
  dir: 'Direktur',
  gaf: 'GAF Manajer',
  amf: 'Asisten Manajer Finance',
  ama: 'Asisten Manajer Accounting',
  staff_mdn: 'Staff Finance Medan',
  staff_jkt: 'Staff Finance Jakarta',
  admin: 'Admin',
};

/** Peran yang melewati pemeriksaan peran pada seluruh titik akhir (SRS-S08). */
export const PERAN_SUPER: KodePeran = 'dir';

/** Cakupan wajib tiap pengguna (ENT-01, K-30). */
export const KODE_CAKUPAN = ['all', 'medan', 'jakarta'] as const;

export const skemaKodeCakupan = z.enum(KODE_CAKUPAN);
export type KodeCakupan = z.infer<typeof skemaKodeCakupan>;

export const NAMA_CAKUPAN: Record<KodeCakupan, string> = {
  all: 'Semua unit',
  medan: 'Kantor Medan',
  jakarta: 'Kantor Jakarta',
};

/** Lokasi akun COA yang dipelihara di HiBudget (ENT-05, K-29). */
export const KODE_LOKASI_AKUN = ['medan', 'jakarta', 'bersama'] as const;

export const skemaKodeLokasiAkun = z.enum(KODE_LOKASI_AKUN);
export type KodeLokasiAkun = z.infer<typeof skemaKodeLokasiAkun>;

export const NAMA_LOKASI_AKUN: Record<KodeLokasiAkun, string> = {
  medan: 'Kantor Medan',
  jakarta: 'Kantor Jakarta',
  bersama: 'Bersama',
};

/** Status pengguna (ENT-01, FR-44d). */
export const KODE_STATUS_PENGGUNA = ['menunggu_aktivasi', 'aktif', 'nonaktif'] as const;

export const skemaKodeStatusPengguna = z.enum(KODE_STATUS_PENGGUNA);
export type KodeStatusPengguna = z.infer<typeof skemaKodeStatusPengguna>;

export const NAMA_STATUS_PENGGUNA: Record<KodeStatusPengguna, string> = {
  menunggu_aktivasi: 'Menunggu aktivasi',
  aktif: 'Aktif',
  nonaktif: 'Nonaktif',
};

/**
 * Apakah pengguna bercakupan `cakupan` boleh menyentuh akun berlokasi `lokasi` (SRS-S05).
 * Penegakan sesungguhnya ada di API (US-10); fungsi ini dipakai bersama oleh API dan web
 * agar layar dan API memakai aturan yang sama.
 */
export function cakupanMencakupAkun(cakupan: KodeCakupan, lokasi: KodeLokasiAkun): boolean {
  if (cakupan === 'all') return true;
  return lokasi === cakupan;
}
