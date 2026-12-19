/**
 * US-88 A (Sprint 14) — pencapaian nilai proyek terhadap Target Penjualan, bertingkat.
 *
 * - (a) Carry Over + Berkontrak,
 * - (b) (a) + Committed Work — **angka pencapaian utama**,
 * - (c) (b) + Leads — "potensi", hanya informasi; tidak dipakai di angka mana pun.
 *
 * Tiap tingkat memuat jumlah (Rp), persen terhadap target, dan sisa terhadap target. Target kosong
 * atau nol → persen dan sisa `null` ("—"). Nilai proyek dianggap tanpa PPN agar sebanding dengan
 * target (Asumsi Sprint 14). Fungsi murni atas `Prisma.Decimal` (SRS-T01).
 */
import { Prisma } from '@prisma/client';
import type { KategoriPendapatan } from '@hibudget/shared';
import type { PrismaService } from '../prisma/prisma.service.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export type KodeTingkat = 'a' | 'b' | 'c';

export interface TingkatPencapaian {
  kode: KodeTingkat;
  label: string;
  /** `true` hanya untuk tingkat (b): angka pencapaian utama. */
  utama: boolean;
  /** `true` untuk tingkat (c): potensi, tidak dipakai di angka lain. */
  potensi: boolean;
  jumlah: string;
  /** Rasio (0,72 = 72%); `null` bila target kosong atau nol. */
  persen: number | null;
  /** Target − jumlah (negatif bila melebihi target); `null` bila target kosong atau nol. */
  sisa: string | null;
}

export interface Pencapaian {
  /** Target Penjualan tahun itu; `null` = belum diisi. */
  target: string | null;
  tingkat: TingkatPencapaian[];
}

export function hitungPencapaian(
  target: D | null,
  perKategori: Partial<Record<KategoriPendapatan, D>>,
): Pencapaian {
  const n = (k: KategoriPendapatan): D => perKategori[k] ?? NOL;
  const a = n('carry_over').add(n('contracted'));
  const b = a.add(n('committed'));
  const c = b.add(n('leads'));
  const ada = target !== null && !target.isZero();
  const tingkat = (
    kode: KodeTingkat,
    label: string,
    jumlah: D,
    utama: boolean,
    potensi: boolean,
  ): TingkatPencapaian => ({
    kode,
    label,
    utama,
    potensi,
    jumlah: jumlah.toFixed(2),
    persen: ada ? jumlah.div(target).toNumber() : null,
    sisa: ada ? target.sub(jumlah).toFixed(2) : null,
  });
  return {
    target: target?.toFixed(2) ?? null,
    tingkat: [
      tingkat('a', 'Carry Over + Berkontrak', a, false, false),
      tingkat('b', 'Ditambah Committed Work', b, true, false),
      tingkat('c', 'Ditambah Leads (potensi)', c, false, true),
    ],
  };
}

/** Memuat nilai proyek tahun itu per kategori lalu menghitung pencapaiannya. */
export async function muatPencapaian(
  klien: Prisma.TransactionClient | PrismaService,
  fiscalYearId: string,
  target: D | null,
): Promise<Pencapaian> {
  const proyek = await klien.proyekTahun.findMany({
    where: { fiscalYearId },
    select: { category: true, anggaran: { select: { amount: true } } },
  });
  const perKategori: Partial<Record<KategoriPendapatan, D>> = {};
  for (const p of proyek) {
    perKategori[p.category] = p.anggaran.reduce(
      (s, a) => s.add(a.amount),
      perKategori[p.category] ?? NOL,
    );
  }
  return hitungPencapaian(target, perKategori);
}
