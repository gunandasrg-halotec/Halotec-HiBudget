/**
 * US-98 (K-60, RUL-37) — realisasi per proyek dari tag transaksi Jurnal.
 *
 * Tag dicocokkan dengan `project.code` persis (tanpa membedakan huruf besar-kecil). Tag yang
 * tidak dikenal tidak menghentikan sinkron: ia dilaporkan di layar Sinkronisasi. Satu transaksi
 * dengan dua tag proyek dihitung ke tag proyek pertama; sisanya dicatat sebagai temuan.
 */
import { Prisma } from '@prisma/client';
import { hitungMarginRealisasi, type MarginRealisasi } from '@hibudget/shared';
import type { TransaksiBertag } from '../jurnal/gateway/antarmuka.js';

const NOL = new Prisma.Decimal(0);

export interface KeluaranAktual {
  /** Per proyek × bulan × jenis × akun. */
  aktual: {
    projectId: string;
    year: number;
    month: number;
    kind: 'penjualan' | 'biaya';
    accountCode: string;
    amount: Prisma.Decimal;
    txCount: number;
  }[];
  /** Per tag × bulan × jenis; `projectId` kosong bila tag belum terdaftar sebagai proyek. */
  tag: {
    tag: string;
    year: number;
    month: number;
    kind: 'penjualan' | 'biaya';
    projectId: string | null;
    amount: Prisma.Decimal;
    txCount: number;
  }[];
  /** Transaksi yang membawa lebih dari satu tag proyek. */
  tagGanda: number;
}

export function kelompokkanAktual(
  transaksi: readonly TransaksiBertag[],
  proyekPerKode: ReadonlyMap<string, string>,
): KeluaranAktual {
  const aktual = new Map<string, KeluaranAktual['aktual'][number]>();
  const tag = new Map<string, KeluaranAktual['tag'][number]>();
  let tagGanda = 0;
  const tambah = <T extends { amount: Prisma.Decimal; txCount: number }>(
    peta: Map<string, T>,
    kunci: string,
    baru: T,
  ) => {
    const ada = peta.get(kunci);
    if (ada) {
      ada.amount = ada.amount.plus(baru.amount);
      ada.txCount += baru.txCount;
    } else peta.set(kunci, baru);
  };

  for (const t of transaksi) {
    const year = t.tanggal.getUTCFullYear();
    const month = t.tanggal.getUTCMonth() + 1;
    const dikenal = t.tags.filter((x) => proyekPerKode.has(x.toLowerCase()));
    const menang = dikenal[0];
    if (dikenal.length > 1) tagGanda++;
    const dihitung = new Set<string>();
    for (const nama of t.tags) {
      const kunciTag = nama.toLowerCase();
      if (dihitung.has(kunciTag)) continue;
      dihitung.add(kunciTag);
      const projectId = proyekPerKode.get(kunciTag) ?? null;
      if (projectId && nama !== menang) continue; // tag proyek kedua tidak dihitung
      tambah(tag, `${kunciTag}|${year}|${month}|${t.jenis}`, {
        tag: nama,
        year,
        month,
        kind: t.jenis,
        projectId,
        amount: t.jumlah,
        txCount: 1,
      });
    }
    if (menang) {
      const projectId = proyekPerKode.get(menang.toLowerCase())!;
      tambah(aktual, `${projectId}|${year}|${month}|${t.jenis}|${t.kodeAkun}`, {
        projectId,
        year,
        month,
        kind: t.jenis,
        accountCode: t.kodeAkun,
        amount: t.jumlah,
        txCount: 1,
      });
    }
  }
  return { aktual: [...aktual.values()], tag: [...tag.values()], tagGanda };
}

/** Mengganti isi bulan yang diterima: `DELETE` lalu `INSERT` (idempoten, SRS-I04). */
export async function tulisAktualProyek(
  trx: Prisma.TransactionClient,
  runId: string,
  tahun: number,
  dariBulan: number,
  sampaiBulan: number,
  transaksi: readonly TransaksiBertag[],
): Promise<KeluaranAktual> {
  const proyek = await trx.proyek.findMany({ select: { id: true, code: true } });
  const peta = new Map(proyek.map((p) => [p.code.toLowerCase(), p.id]));
  const hasil = kelompokkanAktual(transaksi, peta);
  const bulan = { gte: dariBulan, lte: sampaiBulan };
  await trx.aktualProyek.deleteMany({ where: { year: tahun, month: bulan } });
  await trx.tagJurnalTerlihat.deleteMany({ where: { year: tahun, month: bulan } });
  await trx.aktualProyek.createMany({
    data: hasil.aktual.map((a) => ({ ...a, syncRunId: runId })),
  });
  await trx.tagJurnalTerlihat.createMany({ data: hasil.tag });
  return hasil;
}

/** Margin realisasi per proyek untuk satu tahun, dari ENT-29 (US-99, RUL-38). */
export async function muatMarginRealisasi(
  prisma: Pick<Prisma.TransactionClient, 'aktualProyek'>,
  tahun: number,
): Promise<Map<string, MarginRealisasi>> {
  const baris = await prisma.aktualProyek.findMany({ where: { year: tahun } });
  const per = new Map<
    string,
    { inv: Prisma.Decimal; hpp: Prisma.Decimal; biaya: Prisma.Decimal }
  >();
  for (const b of baris) {
    const a = per.get(b.projectId) ?? { inv: NOL, hpp: NOL, biaya: NOL };
    if (b.kind === 'penjualan') a.inv = a.inv.plus(b.amount);
    else {
      a.biaya = a.biaya.plus(b.amount);
      if (b.accountCode.startsWith('5-')) a.hpp = a.hpp.plus(b.amount);
    }
    per.set(b.projectId, a);
  }
  return new Map(
    [...per].map(([id, a]) => [
      id,
      hitungMarginRealisasi({
        adaTransaksi: true,
        invoiceTanpaPpn: a.inv.toFixed(2),
        hppRealisasi: a.hpp.toFixed(2),
        biaya: a.biaya.toFixed(2),
      }),
    ]),
  );
}

export const BELUM_ADA_TRANSAKSI: MarginRealisasi = hitungMarginRealisasi({
  adaTransaksi: false,
  invoiceTanpaPpn: '0.00',
  hppRealisasi: '0.00',
  biaya: '0.00',
});
