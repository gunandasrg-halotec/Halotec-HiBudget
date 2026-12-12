/**
 * Nilai anggaran proyek (US-16, ENT-09, FR-04a, K-26) dan hubungannya dengan anggaran
 * pendapatan kategori × akun (ENT-15).
 */
import { Prisma } from '@prisma/client';
import type { KategoriPendapatan } from '@hibudget/shared';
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

/** Menambah `selisih` pada baris pendapatan (dokumen, akun, kategori, bulan). */
export async function tambahNilaiPendapatan(
  klien: Klien,
  b: {
    annualBudgetId: string;
    accountId: string;
    category: KategoriPendapatan;
    month: number;
    selisih: Prisma.Decimal;
    oleh: string;
  },
): Promise<void> {
  const ada = await klien.barisAnggaranTahunan.findFirst({
    where: {
      annualBudgetId: b.annualBudgetId,
      accountId: b.accountId,
      category: b.category,
      month: b.month,
    },
  });
  if (ada) {
    await klien.barisAnggaranTahunan.update({
      where: { id: ada.id },
      data: { amount: ada.amount.add(b.selisih), updatedBy: b.oleh },
    });
  } else {
    await klien.barisAnggaranTahunan.create({
      data: {
        annualBudgetId: b.annualBudgetId,
        accountId: b.accountId,
        category: b.category,
        month: b.month,
        amount: b.selisih,
        updatedBy: b.oleh,
      },
    });
  }
}

/** Dua belas nilai bulan dari baris ENT-09 (bulan tanpa baris = 0). */
export function bulanDari(baris: { month: number; amount: Prisma.Decimal }[]): Prisma.Decimal[] {
  const bulan = Array.from({ length: 12 }, () => NOL);
  for (const b of baris) bulan[b.month - 1] = b.amount;
  return bulan;
}
