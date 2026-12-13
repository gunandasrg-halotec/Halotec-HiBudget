/**
 * Model lembar ekspor laporan (US-60, FR-42, API-31): satu bentuk tabel yang dirender ke
 * XLSX dan PDF. Angka di XLSX adalah rupiah penuh bertipe numerik; di PDF mengikuti layar
 * (juta rupiah 1 desimal, SRS-U07). `null` = "—" (gerbang RUL-25 atau data belum ada).
 */
import { formatJutaRp, formatPersen } from '@hibudget/shared';

export type SelLaporan = string | null | { rp: number } | { pct: number };
export type JenisBaris = 'baris' | 'bagian' | 'jumlah' | 'sorot';

export interface BarisLembar {
  jenis: JenisBaris;
  sel: SelLaporan[];
}

export interface BagianLembar {
  judul?: string;
  kolom: string[];
  /** Banyaknya kolom label di kiri (rata kiri); sisanya angka. */
  kolomLabel: number;
  baris: BarisLembar[];
}

export interface LembarLaporan {
  judul: string;
  subjudul: string;
  bagian: BagianLembar[];
  catatan: string[];
  /** Bagian `format` file: `anggaran-vs-realisasi-2027-01-03`. */
  namaDasar: string;
}

export const rp = (v: string | null | undefined): SelLaporan =>
  v === null || v === undefined ? null : { rp: Number(v) };
export const pct = (v: number | null | undefined): SelLaporan =>
  v === null || v === undefined ? null : { pct: v };

/** Teks sel seperti di layar. */
export function teksSel(s: SelLaporan): string {
  if (s === null) return '—';
  if (typeof s === 'string') return s;
  if ('rp' in s) return formatJutaRp(s.rp);
  return formatPersen(s.pct);
}

export const KUNCI_FORMAT = ['pdf', 'xlsx'] as const;
export type FormatEkspor = (typeof KUNCI_FORMAT)[number];
