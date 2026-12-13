/**
 * Baris kas tahunan hasil hitung yang tidak disimpan (ENT-17: "D2/D3 dihitung dan tidak
 * disimpan sebagai baris isian").
 *
 * US-35 menyiapkan kerangkanya saja. D2 (biaya tahun berjalan lewat Aturan Waktu Kas,
 * RUL-05) dan D3 (CAPEX) diisi US-40; bunga bank B3 diisi US-38.
 */
import type { PrismaService } from '../prisma/prisma.service.js';
import type { KodeBagian } from './hitung.js';
import type { BarisKas } from './tipe.js';
import { turunanB3 } from './bunga.js';

export interface KonteksTurunan {
  prisma: PrismaService;
  year: number;
  annualBudgetId: string;
  fiscalYearId: string;
}

export async function barisTurunan(
  k: KonteksTurunan,
): Promise<Partial<Record<KodeBagian, BarisKas[]>>> {
  return { ...(await turunanB3(k)) };
}
