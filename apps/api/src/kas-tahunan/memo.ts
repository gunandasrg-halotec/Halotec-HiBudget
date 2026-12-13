/**
 * Memo kas tahunan — bawaan ke tahun berikutnya (US-41, FR-14g, RUL-11, BR-19, BR-20).
 *
 * - RUL-11 memo piutang: `piutang[m] = piutang[m−1] + total_pendapatan[m] − (B1[m] + B2[m])`,
 *   total pendapatan = RUL-01 (Σ baris anggaran akun `revenue`, semua kategori).
 *   `piutang[0]` = Σ `ar_open.outstanding` yang dirujuk baris B1 dokumen (`ref_type ar_open`);
 *   bila belum ada baris B1 hasil tarik: bawaan Desember dokumen tahun lalu (BR-20), selain itu
 *   Σ jadwal B1. (Mockup `cyTotals` memakai Σ jadwal B1 sebagai piutang awal.)
 * - Memo hutang: akrual Desember aturan `nxt_*` yang dibayar tahun+1 (`hutangAkhirTahun`,
 *   US-40); bulan lain nol (mockup hanya mengisi Desember).
 * - BR-20: nilai Desember dokumen tahun Y−1 (versi berlaku, selain itu terbaru) ditampilkan
 *   sebagai bawaan pada tahun Y. Memo Y−1 dihitung satu tingkat saja (tanpa menengok Y−2).
 *
 * Fungsi hitung murni atas `Prisma.Decimal` (SRS-T01); pemuat basis data di bawahnya.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service.js';
import { nolBulan } from './hitung.js';
import { dokumenTahun, muatMasukanBiaya } from './biaya.js';
import { REF_PIUTANG } from './piutang.js';
import { hutangAkhirTahun } from './waktu-kas.js';
import type { KasTahunan } from './tipe.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

/** RUL-11 — memo piutang akhir tiap bulan, berantai dari piutang awal. */
export function hitungMemoPiutang(
  awal: D,
  pendapatan: readonly D[],
  b1: readonly D[],
  b2: readonly D[],
): D[] {
  const hasil: D[] = [];
  let p = awal;
  for (let i = 0; i < 12; i++) {
    p = p
      .add(pendapatan[i] ?? NOL)
      .sub(b1[i] ?? NOL)
      .sub(b2[i] ?? NOL);
    hasil.push(p);
  }
  return hasil;
}

/** Memo hutang: nol kecuali Desember. */
export function deretHutang(desember: D): D[] {
  const d = nolBulan();
  d[11] = desember;
  return d;
}

/**
 * Piutang awal RUL-11: Σ outstanding `ar_open` rujukan B1 bila ada baris B1 hasil tarik;
 * selain itu bawaan tahun lalu bila ada; selain itu Σ jadwal B1.
 */
export function pilihPiutangAwal(p: {
  outstandingB1: D | null;
  bawaan: D | null;
  jadwalB1: readonly D[];
}): D {
  if (p.outstandingB1) return p.outstandingB1;
  if (p.bawaan) return p.bawaan;
  return p.jadwalB1.reduce((s, v) => s.add(v), NOL);
}

interface DataMemo {
  pendapatan: D[];
  b1: D[];
  b2: D[];
  /** Σ outstanding `ar_open` rujukan baris B1; `null` bila belum ada baris B1 hasil tarik. */
  outstandingB1: D | null;
}

async function muatDataMemo(prisma: PrismaService, annualBudgetId: string): Promise<DataMemo> {
  const [pend, nilai, rujukan] = await Promise.all([
    prisma.barisAnggaranTahunan.groupBy({
      by: ['month'],
      where: { annualBudgetId, akun: { type: 'revenue' } },
      _sum: { amount: true },
    }),
    prisma.nilaiKasTahunan.findMany({
      where: { baris: { annualBudgetId, section: { in: ['B1', 'B2'] } } },
      select: { month: true, amount: true, baris: { select: { section: true } } },
    }),
    prisma.barisKasTahunan.findMany({
      where: { annualBudgetId, section: 'B1', refType: REF_PIUTANG },
      select: { refId: true },
    }),
  ]);
  const pendapatan = nolBulan();
  for (const k of pend) pendapatan[k.month - 1] = pendapatan[k.month - 1]!.add(k._sum.amount ?? 0);
  const b1 = nolBulan();
  const b2 = nolBulan();
  for (const n of nilai) {
    const d = n.baris.section === 'B1' ? b1 : b2;
    d[n.month - 1] = d[n.month - 1]!.add(n.amount);
  }
  let outstandingB1: D | null = null;
  if (rujukan.length > 0) {
    const ids = rujukan.flatMap((r) => (r.refId ? [r.refId] : []));
    const ar = await prisma.piutangTerbuka.aggregate({
      where: { id: { in: ids } },
      _sum: { outstanding: true },
    });
    outstandingB1 = ar._sum.outstanding ?? NOL;
  }
  return { pendapatan, b1, b2, outstandingB1 };
}

interface HasilMemo {
  piutang: D[];
  piutangAwal: D;
  hutang: D[];
}

async function hitungMemoDokumen(
  prisma: PrismaService,
  year: number,
  annualBudgetId: string,
  bawaan: D | null,
): Promise<HasilMemo> {
  const [data, masukan] = await Promise.all([
    muatDataMemo(prisma, annualBudgetId),
    muatMasukanBiaya(prisma, year, annualBudgetId),
  ]);
  const piutangAwal = pilihPiutangAwal({
    outstandingB1: data.outstandingB1,
    bawaan,
    jadwalB1: data.b1,
  });
  return {
    piutangAwal,
    piutang: hitungMemoPiutang(piutangAwal, data.pendapatan, data.b1, data.b2),
    hutang: deretHutang(hutangAkhirTahun(masukan).total),
  };
}

/** API-18 — `memo` dokumen tahun `year` beserta bawaan Desember dokumen tahun `year − 1`. */
export async function memoKas(
  prisma: PrismaService,
  year: number,
  annualBudgetId: string,
): Promise<KasTahunan['memo']> {
  const dokLalu = await dokumenTahun(prisma, year - 1);
  const lalu = dokLalu ? await hitungMemoDokumen(prisma, year - 1, dokLalu, null) : null;
  const bawaan = lalu ? { piutang: lalu.piutang[11]!, hutang: lalu.hutang[11]! } : null;
  const ini = await hitungMemoDokumen(prisma, year, annualBudgetId, bawaan?.piutang ?? null);
  return {
    piutang: ini.piutang.map((v) => v.toFixed(2)),
    piutangAwal: ini.piutangAwal.toFixed(2),
    hutang: ini.hutang.map((v) => v.toFixed(2)),
    bawaanTahunLalu: bawaan
      ? { piutang: bawaan.piutang.toFixed(2), hutang: bawaan.hutang.toFixed(2) }
      : null,
  };
}
