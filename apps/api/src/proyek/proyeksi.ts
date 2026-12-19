/**
 * US-86 (Sprint 14) — rencana penjualan bulanan sebagai **proyeksi** nilai proyek (ENT-09).
 *
 * Baris penjualan pada dokumen tahunan (`annual_budget_line`: akun penjualan × kategori × bulan)
 * tidak lagi diketik: seluruhnya ditulis ulang **dari awal** dari nilai proyek setiap kali nilai,
 * kategori, atau akun proyek berubah, dalam transaksi yang sama dengan perubahannya. Pembaca
 * baris itu (Laba Rugi, Anggaran Kas B2, Anggaran vs Realisasi, Penjualan, Dasbor, ekspor)
 * tidak berubah perilakunya; hanya sumbernya.
 *
 * - Kategori yang diproyeksikan: Carry Over, Berkontrak, Committed Work. **Leads tidak** (keputusan 16).
 * - Hanya dokumen yang sedang dipakai (`dokumenTahun`: berlaku, selain itu terbaru) dan masih dapat
 *   disunting (draf/berlaku). Dokumen diajukan atau ditutup, serta versi lama, tidak berubah (BR-02).
 */
import { Prisma } from '@prisma/client';
import {
  KATEGORI_PENDAPATAN,
  bolehSuntingPadaKeadaan,
  type KategoriPendapatan,
} from '@hibudget/shared';
import type { PrismaService } from '../prisma/prisma.service.js';
import { NOL, dokumenTahun } from './nilai-proyek.js';

type Klien = Prisma.TransactionClient | PrismaService;

/** Kategori yang masuk rencana penjualan Laba Rugi dan Anggaran Kas (keputusan 16). */
export const KATEGORI_DIPROYEKSIKAN: readonly KategoriPendapatan[] = KATEGORI_PENDAPATAN.filter(
  (k) => k !== 'leads',
);

export interface HasilProyeksi {
  /** Dokumen yang ditulis ulang; `null` bila tidak ada dokumen atau dokumen terkunci. */
  dokumenId: string | null;
  baris: number;
  total: Prisma.Decimal;
}

/**
 * Menulis ulang proyeksi penjualan dokumen tahun `fiscalYearId` dari nilai proyek. Tidak
 * melakukan apa pun (mengembalikan `dokumenId: null`) bila dokumen terkunci.
 */
export async function bangunUlangProyeksi(
  klien: Klien,
  fiscalYearId: string,
  oleh: string | null,
): Promise<HasilProyeksi> {
  const dok = await dokumenTahun(klien, fiscalYearId);
  if (!dok || !bolehSuntingPadaKeadaan(dok.status)) {
    return { dokumenId: null, baris: 0, total: NOL };
  }

  const proyek = await klien.proyekTahun.findMany({
    where: { fiscalYearId },
    include: { proyek: { select: { revenueAccountId: true } }, anggaran: true },
  });

  // akun → kategori → 12 bulan
  const peta = new Map<string, Map<KategoriPendapatan, Prisma.Decimal[]>>();
  for (const p of proyek) {
    const akun = p.proyek.revenueAccountId;
    const perKategori = peta.get(akun) ?? new Map<KategoriPendapatan, Prisma.Decimal[]>();
    peta.set(akun, perKategori);
    if (!KATEGORI_DIPROYEKSIKAN.includes(p.category)) continue;
    const bulan = perKategori.get(p.category) ?? Array.from({ length: 12 }, () => NOL);
    for (const a of p.anggaran) bulan[a.month - 1] = bulan[a.month - 1]!.add(a.amount);
    perKategori.set(p.category, bulan);
  }

  await klien.barisAnggaranTahunan.deleteMany({
    where: { annualBudgetId: dok.id, akun: { type: 'revenue' } },
  });

  const data: Prisma.BarisAnggaranTahunanCreateManyInput[] = [];
  let total = NOL;
  for (const [accountId, perKategori] of peta) {
    for (const category of KATEGORI_DIPROYEKSIKAN) {
      const bulan = perKategori.get(category) ?? Array.from({ length: 12 }, () => NOL);
      bulan.forEach((amount, i) => {
        total = total.add(amount);
        data.push({
          annualBudgetId: dok.id,
          accountId,
          category,
          month: i + 1,
          amount,
          updatedBy: oleh,
        });
      });
    }
  }
  if (data.length > 0) await klien.barisAnggaranTahunan.createMany({ data });
  return { dokumenId: dok.id, baris: data.length, total };
}
