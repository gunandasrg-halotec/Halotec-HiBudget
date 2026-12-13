/**
 * Pembacaan baris anggaran kas bulanan dan saldo berantai (US-42, FR-15, FR-16, FR-20,
 * RUL-15, RUL-16, BR-06).
 *
 * Saldo awal bulan dihitung langsung saat dibaca (bukan hanya dari kolom `opening_balance`):
 * Januari = `fiscal_year.opening_cash`; bulan berikutnya = saldo akhir minggu 4 bulan sebelumnya
 * bila dokumennya ada, selain itu saldo akhir bulan itu pada anggaran kas tahunan (K-18).
 * Kolom `opening_balance` disegarkan setelah tiap perubahan (`segarkanSaldoAwal`).
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { BarisKasBulananDto } from './tipe.js';
import { MINGGU, hitungSaldoBulan, jumlahMinggu, nolMinggu } from './hitung.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export type Penyimpanan = PrismaService | Prisma.TransactionClient;

const SUMBER_TEKS: Record<string, string> = {
  anggaran: 'Anggaran tahunan',
  jurnal: 'Invoice terbuka (Jurnal)',
  manual: 'Manual',
};

export type BarisDenganNilai = Prisma.BarisKasBulananGetPayload<{
  include: { nilai: true; akun: { select: { code: true } } };
}>;

export const mingguDari = (b: { nilai: { week: number; amount: D }[] }): D[] => {
  const m = nolMinggu();
  for (const n of b.nilai) if (n.week >= 1 && n.week <= MINGGU) m[n.week - 1] = n.amount;
  return m;
};

export function keDto(b: BarisDenganNilai): BarisKasBulananDto {
  const minggu = mingguDari(b);
  const total = jumlahMinggu(minggu);
  const turunan = b.derivedTotal;
  return {
    id: b.id,
    jenis: b.kind,
    sumber: b.source,
    label: b.label,
    keterangan: b.basisNote ?? SUMBER_TEKS[b.source] ?? null,
    akun: b.akun?.code ?? null,
    minggu: minggu.map((v) => v.toFixed(2)),
    total: total.toFixed(2),
    dariKasTahunan: turunan ? turunan.toFixed(2) : null,
    selisih: turunan ? total.sub(turunan).toFixed(2) : null,
    diLuarAnggaran: b.isOutOfBudget,
    dapatDihapus: b.source === 'manual',
  };
}

/** Saldo akhir tiap bulan yang dokumennya ada, urut bulan (indeks = bulan − 1). */
export async function rantaiSaldo(
  prisma: Penyimpanan,
  fiscalYearId: string,
  openingCash: D,
  saldoKasTahunan: (bulan: number) => Promise<D>,
  sampaiBulan: number,
): Promise<{ awal: D[]; akhir: D[] }> {
  const dok = await prisma.anggaranKasBulanan.findMany({
    where: { fiscalYearId, month: { lte: sampaiBulan } },
    include: { baris: { include: { nilai: true } } },
  });
  const perBulan = new Map(dok.map((d) => [d.month, d]));
  const awal: D[] = [];
  const akhir: D[] = [];
  for (let m = 1; m <= sampaiBulan; m++) {
    const sebelum = m === 1 ? openingCash : (akhir[m - 2] ?? NOL);
    const dm = perBulan.get(m);
    // Dokumen bulan sebelumnya belum ada → pakai saldo akhir kas tahunan bulan itu (K-18).
    const mulai = m > 1 && !perBulan.has(m - 1) ? await saldoKasTahunan(m - 1) : sebelum;
    awal.push(mulai);
    if (!dm) {
      akhir.push(mulai);
      continue;
    }
    const pen = dm.baris.filter((b) => b.kind === 'penerimaan').map(mingguDari);
    const pel = dm.baris.filter((b) => b.kind === 'pengeluaran').map(mingguDari);
    akhir.push(hitungSaldoBulan(mulai, pen, pel).akhirBulan);
  }
  return { awal, akhir };
}
