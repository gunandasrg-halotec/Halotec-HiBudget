// Kotak Persetujuan — US-33, FR-24…FR-27, BR-02, BR-07, SRS-S08 (mockup v1.0 `docs()`, `P.setuju`).
//
// Satu tempat untuk aturan "dokumen mana yang tampil" dan "dokumen mana yang menunggu
// pengguna ini", dipakai API `GET /approvals/inbox` dan diuji satuan di sini.
import type { StatusAnggaranKas } from './anggaran-kas.js';
import { BULAN_PANJANG } from './uang.js';
import type { StatusAnggaranTahunan, StatusTampilTahunan } from './anggaran-tahunan.js';
import type { KodePeran } from './peran.js';
import {
  bolehMemutuskanKas,
  bolehMemutuskanTahapTahunan,
  tahapTahunan,
  type PersetujuanTercatat,
} from './persetujuan.js';

/** Jenis dokumen pada kotak, sama dengan ENT-23 `doc_type`. */
export type JenisDokumenPersetujuan = 'annual' | 'monthly_cash';

/** Status tampil butir kotak: tahap tahunan (menunggu_gaf/menunggu_dir) atau status kas. */
export type StatusTampilKotak = StatusTampilTahunan | StatusAnggaranKas;

/** Satu dokumen pada Kotak Persetujuan. */
export interface ButirKotakPersetujuan {
  jenis: JenisDokumenPersetujuan;
  year: number;
  /** Bulan 1–12 untuk anggaran kas; `null` untuk anggaran tahunan. */
  month: number | null;
  id: string;
  /** Mis. "Anggaran Tahunan 2027 — v1" atau "Anggaran Kas Januari 2027 — v1". */
  judul: string;
  /** "Alur berurutan" (K-04) atau "Alur paralel" (K-12). */
  alur: string;
  status: StatusAnggaranTahunan | StatusAnggaranKas;
  statusTampil: StatusTampilKotak;
  /** Dokumen menunggu keputusan pengguna ini sekarang (SRS-S08 berlaku). */
  menungguSaya: boolean;
  persetujuan: { gaf: string | null; dir: string | null };
  diajukan: string | null;
  /** Alasan penolakan terakhir selama dokumen kembali draf (FR-26, BR-07). */
  catatanTolak: string | null;
}

export interface KotakPersetujuan {
  jumlahMenungguSaya: number;
  dokumen: ButirKotakPersetujuan[];
}

export const ALUR_TAHUNAN = 'Alur berurutan';
export const ALUR_KAS = 'Alur paralel';

export function judulAnggaranTahunan(year: number, version: number): string {
  return `Anggaran Tahunan ${year} — v${version}`;
}

/** Anggaran kas tidak berversi (ENT-20); mockup tetap menulis "— v1". */
export function judulAnggaranKas(year: number, month: number): string {
  return `Anggaran Kas ${BULAN_PANJANG[month - 1] ?? `bulan ${month}`} ${year} — v1`;
}

/**
 * Anggaran tahunan tampil bila sudah keluar dari draf, atau selalu bagi penyusunnya
 * (Asisten Manajer Finance dan Asisten Manajer Accounting) — mockup `docs()`.
 */
export function tahunanTampilDiKotak(
  peran: readonly KodePeran[],
  status: StatusAnggaranTahunan,
): boolean {
  return status !== 'draf' || peran.includes('amf') || peran.includes('ama');
}

/** Anggaran kas draf hanya tampil bagi penyusunnya, Asisten Manajer Finance (mockup `docs()`). */
export function kasTampilDiKotak(peran: readonly KodePeran[], status: StatusAnggaranKas): boolean {
  return status !== 'draf' || peran.includes('amf');
}

/**
 * Anggaran tahunan menunggu pengguna ini: ia berhak memutuskan tahap yang sedang berjalan.
 * Direktur (Super User) tidak menunggu pada tahap `menunggu_gaf` (SRS-S08).
 */
export function tahunanMenungguSaya(
  peran: readonly KodePeran[],
  superUser: boolean,
  status: StatusAnggaranTahunan,
  disetujui: PersetujuanTercatat,
): boolean {
  return bolehMemutuskanTahapTahunan(peran, superUser, tahapTahunan(status, disetujui));
}

/** Anggaran kas menunggu pengguna ini: kursinya belum terisi (K-12). */
export function kasMenungguSaya(
  peran: readonly KodePeran[],
  superUser: boolean,
  status: StatusAnggaranKas,
  disetujui: PersetujuanTercatat,
): boolean {
  return bolehMemutuskanKas(peran, superUser, status, disetujui);
}

/** Urutan kotak: yang menunggu saya dulu, lalu tahunan, lalu kas per tahun dan bulan. */
export function urutkanKotak(daftar: readonly ButirKotakPersetujuan[]): ButirKotakPersetujuan[] {
  const kunci = (b: ButirKotakPersetujuan) => [
    b.menungguSaya ? 0 : 1,
    b.jenis === 'annual' ? 0 : 1,
    b.year,
    b.month ?? 0,
  ];
  return [...daftar].sort((a, b) => {
    const ka = kunci(a);
    const kb = kunci(b);
    for (let i = 0; i < ka.length; i++) {
      const beda = ka[i]! - kb[i]!;
      if (beda !== 0) return beda;
    }
    return 0;
  });
}
