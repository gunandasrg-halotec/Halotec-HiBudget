// Daftar akun (COA) — ENT-05, FR-02, FR-05a, US-14.
import { z } from 'zod';

/** Bagian laba rugi yang dianggarkan (API-06 `section`, ENT-06). */
export const BAGIAN_AKUN = ['pendapatan', 'hpp', 'opex', 'lain'] as const;
export type BagianAkun = (typeof BAGIAN_AKUN)[number];
export const skemaBagianAkun = z.enum(BAGIAN_AKUN);

export type JenisAkun =
  'revenue' | 'cogs' | 'opex' | 'other_income' | 'other_expense' | 'asset' | 'liability' | 'equity';

/** Jenis akun laba rugi pada tiap bagian; akun neraca tidak dianggarkan di HiBudget. */
export const JENIS_PER_BAGIAN: Record<BagianAkun, readonly JenisAkun[]> = {
  pendapatan: ['revenue'],
  hpp: ['cogs'],
  opex: ['opex'],
  lain: ['other_income', 'other_expense'],
};

export const JENIS_LABA_RUGI: readonly JenisAkun[] = Object.values(JENIS_PER_BAGIAN).flat();

/** Kolom "Jenis di HiBudget" pada mockup `P.akun`. */
export const NAMA_JENIS_AKUN: Record<JenisAkun, string> = {
  revenue: 'Pendapatan',
  cogs: 'HPP',
  opex: 'Beban Operasional',
  other_income: 'Pendapatan Lain',
  other_expense: 'Beban Lain',
  asset: 'Aset',
  liability: 'Kewajiban',
  equity: 'Ekuitas',
};
