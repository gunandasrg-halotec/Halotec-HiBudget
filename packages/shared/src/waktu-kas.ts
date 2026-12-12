// Aturan waktu kas — ENT-11, ENT-12, ENT-13, RUL-04, FR-17, FR-17a, FR-18, K-13, K-25.
import { z } from 'zod';
import type { KategoriPendapatan } from './proyek.js';

/**
 * Pilihan waktu bayar/tagih, mengikuti `RULE_OPT` pada mockup v1.0 (K-01). SRS RUL-04 hanya
 * menyebut enam; mockup memuat sebelas. Lihat DOCS/issues/2026-12-12_pilihan-waktu-kas.md.
 */
export const WAKTU_KAS = [
  'ini_w1',
  'ini_w2',
  'ini_w3',
  'ini_w4',
  'ini_rata',
  'nxt_w1',
  'nxt_w2',
  'nxt_w3',
  'nxt_w4',
  'nxt_rata',
  'nonkas',
] as const;
export type WaktuKas = (typeof WAKTU_KAS)[number];
export const skemaWaktuKas = z.enum(WAKTU_KAS);

export const NAMA_WAKTU_KAS: Record<WaktuKas, string> = {
  ini_w1: 'Bulan berjalan · minggu 1',
  ini_w2: 'Bulan berjalan · minggu 2',
  ini_w3: 'Bulan berjalan · minggu 3',
  ini_w4: 'Bulan berjalan · minggu 4',
  ini_rata: 'Bulan berjalan · tersebar rata',
  nxt_w1: 'Bulan berikut · minggu 1',
  nxt_w2: 'Bulan berikut · minggu 2',
  nxt_w3: 'Bulan berikut · minggu 3',
  nxt_w4: 'Bulan berikut · minggu 4',
  nxt_rata: 'Bulan berikut · tersebar rata',
  nonkas: 'Non-kas (tidak masuk anggaran kas)',
};

/** Aturan bawaan, disalin dari `KAS_RULES` pada mockup v1.0; akun dicakup lewat awalan kode. */
export const ATURAN_KAS_BAWAAN: readonly {
  label: string;
  awalan: readonly string[];
  waktu: WaktuKas;
  capex?: true;
}[] = [
  {
    label: 'Gaji karyawan (5-3xxxx, 6-41/42/43)',
    awalan: ['5-3', '6-41', '6-42', '6-43'],
    waktu: 'ini_w4',
  },
  {
    label: 'Pembelian software & hardware (5-11, 5-12)',
    awalan: ['5-11', '5-12'],
    waktu: 'ini_w2',
  },
  {
    label: 'Sertifikasi & material pendukung (5-13, 5-14)',
    awalan: ['5-13', '5-14'],
    waktu: 'ini_w2',
  },
  { label: 'Cargo & bea masuk (5-21)', awalan: ['5-21'], waktu: 'ini_w1' },
  { label: 'PPh 22/23 (5-40)', awalan: ['5-40'], waktu: 'nxt_w2' },
  { label: 'Biaya proyek (5-5xxxx)', awalan: ['5-5'], waktu: 'ini_rata' },
  { label: 'Biaya maintenance (5-7xxxx)', awalan: ['5-7'], waktu: 'ini_rata' },
  {
    label: 'Marketing & perjalanan (6-13, 6-14, 6-2)',
    awalan: ['6-13', '6-14', '6-2'],
    waktu: 'ini_rata',
  },
  { label: 'Biaya karyawan (6-3xxxx)', awalan: ['6-3'], waktu: 'ini_w2' },
  { label: 'Sewa kantor Medan & Jakarta (6-56, 6-66)', awalan: ['6-56', '6-66'], waktu: 'ini_w1' },
  { label: 'Leasing kendaraan (6-67)', awalan: ['6-67'], waktu: 'ini_w2' },
  {
    label: 'Operasional kantor (6-51…6-55, 6-61…6-65)',
    awalan: ['6-51', '6-53', '6-54', '6-55', '6-61', '6-62', '6-63', '6-64', '6-65'],
    waktu: 'ini_rata',
  },
  {
    label: 'Bank, LAN, hukum & konsultan (6-45…6-47)',
    awalan: ['6-45', '6-46', '6-47'],
    waktu: 'ini_w3',
  },
  { label: 'Penyusutan (6-48) — dihitung di Jurnal', awalan: ['6-48'], waktu: 'nonkas' },
  { label: 'Beban lain (9-xxxxx)', awalan: ['9-'], waktu: 'ini_w3' },
  { label: 'Pembelian aset / CAPEX', awalan: [], waktu: 'ini_w2', capex: true },
];

/** Aturan penagihan bawaan per kategori pendapatan (`RCOLL` pada mockup, FR-18). */
export const WAKTU_TAGIH_BAWAAN: Record<KategoriPendapatan, WaktuKas> = {
  carry_over: 'nxt_w2',
  contracted: 'nxt_w3',
  committed: 'nxt_w3',
  leads: 'nxt_w4',
};

/** Akun biaya yang wajib tercakup aturan (RUL-06): HPP, beban operasional, dan beban lain. */
export const JENIS_AKUN_BIAYA = ['cogs', 'opex', 'other_expense'] as const;
