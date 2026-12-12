// Master proyek & kategori pendapatan — ENT-07, ENT-08, FR-03, FR-04, K-07, K-26.
import { z } from 'zod';

/** Empat kategori pendapatan, urutan mockup `KATS` (FR-04, K-26). */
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
