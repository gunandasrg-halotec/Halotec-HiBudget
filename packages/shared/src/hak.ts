// Kebijakan hak akses — peran × cakupan (US-10, SRS-S05, SRS-S06, SRS-S08, K-30, K-31).
//
// Berkas ini adalah satu-satunya tempat matriks hak akses SRS §6.2 ditulis. API
// menegakkannya lewat penjaga (`apps/api/src/akses/`), web memakainya untuk memilih
// tombol yang ditampilkan. Menyembunyikan tombol **bukan** penegakan: keputusan yang
// mengikat selalu diambil di API (SRS-S05).
import { KODE_PERAN, PERAN_SUPER, type KodeCakupan, type KodePeran } from './peran.js';
import type { KodeLokasiAkun } from './peran.js';
import { cakupanMencakupAkun } from './peran.js';

/**
 * Kemampuan = satu baris matriks hak akses SRS §6.2. Titik akhir meminta kemampuan,
 * bukan peran, sehingga perubahan matriks cukup dilakukan di sini.
 */
export const KEMAMPUAN = [
  'lihat_anggaran',
  'isi_anggaran_tahunan',
  'isi_target_penjualan',
  'ubah_nilai_proyek',
  'ubah_hpp_proyek',
  'isi_anggaran_kas_tahunan',
  'isi_anggaran_kas',
  'ajukan_dokumen',
  'setujui_tahunan_tahap1',
  'setujui_tahunan_tahap2',
  'setujui_kas',
  'tutup_dokumen',
  'buka_kembali_dokumen',
  'kelola_aturan_waktu_kas',
  'kelola_master',
  'picu_sinkronisasi',
  'kelola_pengguna',
  'lihat_log_audit',
  'kelola_tahun_anggaran',
  'kelola_lokasi_akun',
  'lihat_kotak_persetujuan',
  'lihat_laporan',
] as const;

export type Kemampuan = (typeof KEMAMPUAN)[number];

/**
 * Matriks hak akses SRS §6.2 (FR-44, K-08, K-15), apa adanya.
 *
 * Peran `dir` sengaja **tidak** didaftarkan pada baris yang terbuka baginya hanya
 * karena Super User; pintasan itu ditangani `bolehKemampuan` agar terlihat jelas
 * mana hak yang melekat pada peran dan mana yang datang dari K-31.
 */
export const PERAN_BERKEMAMPUAN: Record<Kemampuan, readonly KodePeran[]> = {
  lihat_anggaran: ['dir', 'gaf', 'amf', 'ama', 'staff_mdn', 'staff_jkt', 'admin'],
  isi_anggaran_tahunan: ['amf', 'staff_mdn', 'staff_jkt'],
  // US-85 — Target Penjualan satu nilai per tahun diisi Direktur saja (Sprint 14, keputusan 1 dan 9).
  isi_target_penjualan: ['dir'],
  // US-86 — nilai proyek (sumber rencana penjualan bulanan): AMF, GAF Manajer, Direktur. Menambah
  // proyek dan mengubah kategori tetap `kelola_master` (Sprint 14, keputusan 9).
  ubah_nilai_proyek: ['amf', 'gaf', 'dir'],
  // US-92 (K1, default) — HPP proyek: hak yang sama dengan nilai proyek. HPP umum tetap pada hak isian anggaran.
  ubah_hpp_proyek: ['amf', 'gaf', 'dir'],
  isi_anggaran_kas_tahunan: ['amf'],
  // US-42…US-45 — anggaran kas mingguan disusun dan disunting Asisten Manajer Finance (K-21).
  // SRS §6.2 hanya menyebut kas tahunan; perluasan ini dicatat di DOCS/issues.
  isi_anggaran_kas: ['amf'],
  ajukan_dokumen: ['amf'],
  setujui_tahunan_tahap1: ['gaf'],
  setujui_tahunan_tahap2: ['dir'],
  setujui_kas: ['dir', 'gaf'],
  tutup_dokumen: ['dir', 'gaf'],
  buka_kembali_dokumen: ['dir'],
  kelola_aturan_waktu_kas: ['amf'],
  kelola_master: ['amf'],
  picu_sinkronisasi: ['gaf', 'amf', 'admin'],
  kelola_pengguna: ['dir', 'admin'],
  lihat_log_audit: ['gaf', 'admin'],
  // Tidak ada di SRS §6.2; diambil dari mockup v1.0 `P.tahun` (GAF Manajer, Admin, Super User)
  // dan teks hak GAF Manajer pada `P.user` (K-01). Lihat DOCS/issues/2026-12-12_hak-tahun-anggaran.md.
  kelola_tahun_anggaran: ['gaf', 'admin'],
  // Backlog US-14: "kolom lokasi dapat disunting Admin/AMF". Tidak ada di SRS §6.2.
  kelola_lokasi_akun: ['amf', 'admin'],
  // US-33 — Kotak Persetujuan (PRD §4 tabel layar "Dir, MK, AMF, AMA"; mockup `NAV`
  // 'setuju' = 'dir mk amf ama'). Tidak ada di SRS §6.2.
  lihat_kotak_persetujuan: ['dir', 'gaf', 'amf', 'ama'],
  // US-57…US-60 — layar Anggaran vs Realisasi, Pendapatan, Laporan Kas Mingguan dan ekspornya
  // (PRD §4 tabel layar; mockup `NAV` 'avr'/'pend'/'lapkas' = 'dir mk amf ama'). Dasbor memakai `lihat_anggaran`.
  lihat_laporan: ['dir', 'gaf', 'amf', 'ama'],
};

/**
 * Kemampuan yang **tidak** dilewati Super User (SRS-S08, K-31).
 *
 * Direktur membuka seluruh menu dan seluruh tindakan, tetapi urutan persetujuan tetap
 * berlaku: tahap yang menjadi kewenangan GAF Manajer tetap hanya dapat diputuskan
 * GAF Manajer. Tanpa pengecualian ini, satu orang dapat menyetujui dua tahap sekaligus.
 */
export const TANPA_PINTASAN_SUPER: readonly Kemampuan[] = ['setujui_tahunan_tahap1'];

/** Apakah pemegang `peran` (dengan atau tanpa penanda Super User) memiliki `kemampuan`. */
export function bolehKemampuan(
  peran: readonly KodePeran[],
  superUser: boolean,
  kemampuan: Kemampuan,
): boolean {
  const langsung = PERAN_BERKEMAMPUAN[kemampuan].some((p) => peran.includes(p));
  if (langsung) return true;

  // Pintasan Super User (K-31), kecuali tahap persetujuan milik peran lain (SRS-S08).
  const super_ = superUser || peran.includes(PERAN_SUPER);
  return super_ && !TANPA_PINTASAN_SUPER.includes(kemampuan);
}

/**
 * Peran yang dicatat sebagai pelaku di `audit_log` (SRS-S08).
 *
 * Seorang pengguna dapat memegang lebih dari satu peran (ENT-03), sehingga pelakunya
 * harus dipilih secara pasti, bukan diambil sembarang dari daftar. Peran Super User
 * selalu menang — itulah "penanda peran" yang diminta SRS-S08; selebihnya diambil
 * peran paling senior menurut urutan `KODE_PERAN`.
 *
 * Mengembalikan `null` bila pengguna tidak memegang peran apa pun; pelaku tanpa peran
 * dicatat apa adanya, tidak ditebak.
 */
export function peranAktor(peran: readonly KodePeran[], superUser = false): KodePeran | null {
  if (peran.length === 0) return null;
  if (superUser && peran.includes(PERAN_SUPER)) return PERAN_SUPER;
  return KODE_PERAN.find((kode) => peran.includes(kode)) ?? null;
}

/**
 * SRS-S05 — apakah pengguna bercakupan `cakupan` boleh **menyunting** baris anggaran
 * pada akun berlokasi `lokasi`.
 *
 * Pengguna `medan`/`jakarta` hanya akun berlokasi sama; akun `bersama` (pembelian,
 * marketing, GAF) hanya untuk cakupan `all` (K-29, K-30).
 */
export function bolehSuntingAkun(cakupan: KodeCakupan, lokasi: KodeLokasiAkun): boolean {
  return cakupanMencakupAkun(cakupan, lokasi);
}

/**
 * Keadaan dokumen yang masih boleh disunting (SRS-S06, K-24).
 *
 * Dokumen anggaran tahunan dan kas memakai siklus yang sama: `draf` dan `berlaku`
 * dapat disunting; `diajukan`, `disetujui`, dan `ditutup` tidak. Super User pun tidak
 * melewati pemeriksaan ini (SRS-S08).
 */
export const KEADAAN_DAPAT_DISUNTING = ['penyusunan', 'draf', 'berlaku'] as const;

export function bolehSuntingPadaKeadaan(
  keadaan: string,
  diizinkan: readonly string[] = KEADAAN_DAPAT_DISUNTING,
): boolean {
  return diizinkan.includes(keadaan);
}
