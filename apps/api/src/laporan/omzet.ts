/**
 * RUL-27 / BR-30 / BR-30a / K-35 — pemisahan omzet (kas diterima) menurut tahun terbit
 * invoice yang dilunasi. Fungsi murni agar dapat diuji satuan (SRS-T01).
 *
 * Tahun invoice diambil dari `issue_date` bila invoicenya ada di salinan; bila tidak, dari
 * tahun pada nomor invoice (mis. `HI.067/GA/INV/VIII/2025`). Pembayaran invoice tahun-tahun
 * sebelumnya = komponen "tahun lalu"; selebihnya "tahun ini". Pendapatan (invoice terbit)
 * tidak dijumlahkan dengan omzet.
 */
import { Prisma } from '@prisma/client';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

/** Tahun empat digit terakhir pada nomor invoice (1990–2099), atau `null`. */
export function tahunDariNomorInvoice(nomor: string): number | null {
  const semua = [...nomor.matchAll(/(?<!\d)((?:19[9]|20\d)\d)(?!\d)/g)];
  const terakhir = semua.at(-1);
  return terakhir ? Number(terakhir[1]) : null;
}

export interface PenerimaanOmzet {
  paidDate: Date;
  invoiceNumber: string;
  amount: D;
}

export interface OmzetBulanan {
  /** Indeks 0 = Januari. Pembayaran invoice yang terbit pada tahun berjalan. */
  tahunIni: D[];
  /** Pembayaran invoice yang terbit pada tahun-tahun sebelumnya. */
  tahunLalu: D[];
  /** Pembayaran yang tahun invoicenya tidak dapat ditentukan (dihitung ke "tahun ini"). */
  takDikenal: D[];
}

const nol12 = (): D[] => Array.from({ length: 12 }, () => NOL);

/**
 * @param tahun tahun anggaran yang ditampilkan
 * @param tahunInvoice peta nomor invoice → tahun terbit dari `real_invoice` (diutamakan)
 */
export function pecahOmzet(
  tahun: number,
  penerimaan: readonly PenerimaanOmzet[],
  tahunInvoice: ReadonlyMap<string, number>,
): OmzetBulanan {
  const hasil: OmzetBulanan = { tahunIni: nol12(), tahunLalu: nol12(), takDikenal: nol12() };
  for (const p of penerimaan) {
    if (p.paidDate.getUTCFullYear() !== tahun) continue;
    const b = p.paidDate.getUTCMonth();
    const tahunTerbit = tahunInvoice.get(p.invoiceNumber) ?? tahunDariNomorInvoice(p.invoiceNumber);
    if (tahunTerbit === null) {
      hasil.takDikenal[b] = hasil.takDikenal[b]!.add(p.amount);
      hasil.tahunIni[b] = hasil.tahunIni[b]!.add(p.amount);
    } else if (tahunTerbit < tahun) {
      hasil.tahunLalu[b] = hasil.tahunLalu[b]!.add(p.amount);
    } else {
      hasil.tahunIni[b] = hasil.tahunIni[b]!.add(p.amount);
    }
  }
  return hasil;
}
