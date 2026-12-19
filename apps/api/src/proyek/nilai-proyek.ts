/**
 * Nilai proyek (US-16, ENT-09, FR-04a). Sejak US-86 nilai ini sumber rencana penjualan bulanan
 * (`./proyeksi.ts`), bukan rincian target.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service.js';

type Klien = Prisma.TransactionClient | PrismaService;

export const NOL = new Prisma.Decimal(0);

/** Dokumen yang dipakai untuk tahun itu: versi berlaku, selain itu versi terbaru (API-11). */
export async function dokumenTahun(klien: Klien, fiscalYearId: string) {
  const semua = await klien.anggaranTahunan.findMany({
    where: { fiscalYearId },
    orderBy: { version: 'desc' },
  });
  return semua.find((d) => d.status === 'berlaku') ?? semua[0] ?? null;
}

/** Dua belas nilai bulan dari baris ENT-09 (bulan tanpa baris = 0). */
export function bulanDari(baris: { month: number; amount: Prisma.Decimal }[]): Prisma.Decimal[] {
  const bulan = Array.from({ length: 12 }, () => NOL);
  for (const b of baris) bulan[b.month - 1] = b.amount;
  return bulan;
}
