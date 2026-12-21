// Master proyek & kategori penjualan — ENT-07, ENT-08, FR-03, FR-04, K-07, K-26.
import { z } from 'zod';

/** Empat kategori penjualan, urutan mockup `KATS` (FR-04, K-26). */
export const KATEGORI_PENDAPATAN = ['carry_over', 'contracted', 'committed', 'leads'] as const;
export type KategoriPendapatan = (typeof KATEGORI_PENDAPATAN)[number];
export const skemaKategoriPendapatan = z.enum(KATEGORI_PENDAPATAN);

/** Sebutan mockup `KAT` (K-33). */
export const NAMA_KATEGORI: Record<KategoriPendapatan, string> = {
  carry_over: 'Carry Over',
  contracted: 'Berkontrak (Contracted Work)',
  committed: 'Committed Work',
  leads: 'Leads',
};

/** Warna penanda kategori, mockup `KATC`. */
export const WARNA_KATEGORI: Record<KategoriPendapatan, string> = {
  carry_over: '#4b4f58',
  contracted: '#d52b39',
  committed: '#e8a020',
  leads: '#8795a8',
};

/** Kode proyek mengikuti mockup: `P-27-03` = proyek ketiga yang dimulai 2027. */
export function kodeProyek(tahunMulai: number, urutan: number): string {
  return `P-${String(tahunMulai % 100).padStart(2, '0')}-${String(urutan).padStart(2, '0')}`;
}

/**
 * US-92 (K-58) — akun HPP yang boleh dianggarkan per proyek: akun `cogs` (5-xxxxx) kecuali
 * kelompok 5-40000 (PPh 22/23), yang selalu HPP umum.
 */
export const AWALAN_KELOMPOK_HPP_UMUM = '5-4';

export function akunHppProyek(akun: { code: string; type: string; isGroup?: boolean }): boolean {
  return akun.type === 'cogs' && !akun.isGroup && !akun.code.startsWith(AWALAN_KELOMPOK_HPP_UMUM);
}

/**
 * US-95 / RUL-36 — margin rencana satu proyek (atau kategori).
 *
 * - `hppBelumDiisi`: HPP proyek 0 → bukan margin 100%.
 * - `persen` `null` bila nilai proyek 0 (pembagi nol).
 * Nilai berupa string desimal (SRS-A06); aritmetika dengan BigInt sen agar tanpa pembulatan `number`.
 */
export interface MarginProyek {
  margin: string;
  persen: number | null;
  hppBelumDiisi: boolean;
}

export function keSen(v: string): bigint {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(v.trim());
  if (!m) return BigInt(0);
  const sen = BigInt(m[2]!) * BigInt(100) + BigInt(((m[3] ?? '') + '00').slice(0, 2));
  return m[1] ? -sen : sen;
}

export function dariSen(s: bigint): string {
  const neg = s < BigInt(0);
  const a = neg ? -s : s;
  const bulat = a / BigInt(100);
  const sen = String(a % BigInt(100)).padStart(2, '0');
  return `${neg ? '-' : ''}${bulat}.${sen}`;
}

export function hitungMargin(nilaiProyek: string, hppProyek: string): MarginProyek {
  const nilai = keSen(nilaiProyek);
  const hpp = keSen(hppProyek);
  const margin = nilai - hpp;
  return {
    margin: dariSen(margin),
    persen: nilai === BigInt(0) ? null : Number((margin * BigInt(10000)) / nilai) / 10000,
    hppBelumDiisi: hpp === BigInt(0),
  };
}

/** `a − b` pada string desimal uang (dua desimal, tanpa pembulatan `number`). */
export function kurangiUang(a: string, b: string): string {
  return dariSen(keSen(a) - keSen(b));
}
