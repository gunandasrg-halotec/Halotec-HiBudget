// Item aset CAPEX (US-17, FR-09, K-10, ENT-10). Item ditambah langsung di HiBudget dan
// dianggarkan per bulan perolehan; penyusutan tidak dihitung (dihitung di Jurnal).
import { z } from 'zod';

/** Kategori aset — pilihan modal "Tambah item aset CAPEX" pada mockup v1.0. */
export const KATEGORI_ASET = [
  'Hardware',
  'Kendaraan',
  'Peralatan kantor',
  'Peralatan teknis',
  'Bangunan & sarana',
] as const;
export type KategoriAset = (typeof KATEGORI_ASET)[number];
export const skemaKategoriAset = z.enum(KATEGORI_ASET);

/** Kode item mengikuti mockup: `A-1`, `A-2`, … */
export function kodeAset(urutan: number): string {
  return `A-${urutan}`;
}

/** Urutan dari kode `A-n`; 0 bila bentuknya lain. */
export function urutanAset(kode: string): number {
  const m = /^A-(\d+)$/.exec(kode);
  return m ? Number(m[1]) : 0;
}
