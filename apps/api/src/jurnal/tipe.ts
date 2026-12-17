// Tipe bersama untuk pembacaan berkas ekspor Mekari Jurnal (US-68, SRS-T04).
import { Prisma } from '@prisma/client';

export type Uang = Prisma.Decimal;
export const Uang = Prisma.Decimal;
export const NOL = new Prisma.Decimal(0);

/** Satu baris buku besar setelah diurai. */
export interface BarisBukuBesar {
  kodeAkun: string;
  namaAkun: string;
  tanggal: Date;
  transaksi: string;
  nomor: string;
  keterangan: string;
  debit: Uang;
  kredit: Uang;
  saldo: Uang;
  tags: string;
  /** Produk/proyek bila kolomnya dipetakan pada impor CSV; kosong pada ekspor Jurnal baku. */
  produk: string;
}

export interface AkunJurnal {
  kode: string;
  nama: string;
}

/** Realisasi satu akun pada satu bulan (ENT-27). */
export interface RealisasiBulanan {
  kodeAkun: string;
  /** 1..12 */
  bulan: number;
  jumlah: Uang;
}

/** Invoice penjualan yang terbaca dari baris piutang (ENT-28). */
export interface InvoiceJurnal {
  nomor: string;
  tanggalTerbit: Date;
  /** Total invoice termasuk PPN (K-53). */
  jumlah: Uang;
  /**
   * Porsi PPN dalam `jumlah` (K-53, K-54). `null` bila tidak dapat dipisahkan (mis. berkas CSV
   * tanpa akun PPN keluaran); disimpan 0 dan layar memberi peringatan.
   */
  pajak?: Uang | null;
}

/** Penerimaan pembayaran (ENT-29). */
export interface PenerimaanJurnal {
  tanggalBayar: Date;
  nomorInvoice: string;
  jumlah: Uang;
  rekening: string;
}

/** Saldo akhir bulan satu rekening kas/bank (ENT-30). */
export interface SaldoBankBulanan {
  kodeAkun: string;
  namaAkun: string;
  /** 1..12 */
  bulan: number;
  tanggal: Date;
  saldo: Uang;
}

export interface HasilUraiBukuBesar {
  periodeDari: Date;
  periodeSampai: Date;
  tahun: number;
  jumlahBaris: number;
  akun: AkunJurnal[];
  totalDebit: Uang;
  totalKredit: Uang;
  /** Saldo awal per akun (baris `Saldo Awal`, bertanggal 31/12 tahun sebelumnya). */
  saldoAwal: Map<string, Uang>;
  /** Saldo akhir per akun, konvensi debit positif (sama dengan neraca Jurnal). */
  saldoAkhir: Map<string, Uang>;
  realisasiBulanan: RealisasiBulanan[];
  invoice: InvoiceJurnal[];
  /** Berkas memuat akun PPN keluaran (2-12100): PPN dapat dipisahkan dari piutang usaha (US-81). */
  adaAkunPpnKeluaran: boolean;
  penerimaan: PenerimaanJurnal[];
  saldoBankBulanan: SaldoBankBulanan[];
  /** Saldo kas dan bank pada awal tahun (ENT-04 `opening_cash`). */
  kasAwalTahun: Uang;
}
