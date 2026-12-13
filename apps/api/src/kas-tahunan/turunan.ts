/**
 * Baris kas tahunan hasil hitung yang tidak disimpan (ENT-17: "D2/D3 dihitung dan tidak
 * disimpan sebagai baris isian").
 *
 * US-35 menyiapkan kerangkanya. D2 (biaya tahun berjalan lewat Aturan Waktu Kas, RUL-05) dan
 * D3 (CAPEX) dihitung di `biaya.ts` (US-40); bunga bank B3 diisi US-38.
 */
import type { PrismaService } from '../prisma/prisma.service.js';
import type { KodeBagian } from './hitung.js';
import type { BarisKas } from './tipe.js';
import { turunanB3 } from './bunga.js';
import { barisBiayaKas } from './biaya.js';

export interface KonteksTurunan {
  prisma: PrismaService;
  year: number;
  annualBudgetId: string;
  fiscalYearId: string;
}

export interface HasilTurunan {
  baris: Partial<Record<KodeBagian, BarisKas[]>>;
  /** Peringatan per bagian, ditampilkan sebagai teks kecil (mis. RUL-06 pada D2). */
  peringatan: Partial<Record<KodeBagian, string[]>>;
}

export async function barisTurunan(k: KonteksTurunan): Promise<HasilTurunan> {
  const [b3, biaya] = await Promise.all([
    turunanB3(k),
    barisBiayaKas(k.prisma, k.year, k.annualBudgetId),
  ]);
  return {
    baris: { ...b3, D2: biaya.D2, D3: biaya.D3 },
    peringatan: { D2: biaya.peringatan },
  };
}
