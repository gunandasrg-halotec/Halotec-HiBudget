// US-47 — antarmuka `JurnalGateway` (SRS-A04, SRS-I01, SRS-I02).
//
// Satu-satunya pintu ke Mekari Jurnal. Antarmukanya ditulis dalam istilah domain, bukan
// istilah Jurnal; modul lain tidak boleh mengenal MCP (K-03). Semua metode hanya membaca:
// HiBudget tidak pernah menulis ke Jurnal (BR-14).
import type { PengeluaranKasHarian } from '../pengeluaran-kas.js';
import type {
  AkunJurnal,
  InvoiceJurnal,
  PenerimaanJurnal,
  RealisasiBulanan,
  SaldoBankBulanan,
  Uang,
} from '../tipe.js';

export const JURNAL_GATEWAY = Symbol('JURNAL_GATEWAY');

/** Dilempar bila sumber realisasi tidak dapat dijangkau (SRS-I05, FR-37, ERR-05). */
export class JurnalTidakTersedia extends Error {
  constructor(pesan = 'MCP Jurnal tidak tersedia.') {
    super(pesan);
    this.name = 'JurnalTidakTersedia';
  }
}

/** Invoice penjualan beserta produk dan saldo terbayarnya (ENT-28). */
export interface InvoicePenjualan extends InvoiceJurnal {
  pelanggan: string | null;
  /** Kode akun penjualan pada invoice. */
  kodeAkun: string | null;
  produkId: string | null;
  produkNama: string | null;
  terbayar: Uang;
  /** Porsi PPN dalam `jumlah` (K-53, K-54); 0 bila tanpa PPN atau tidak dapat dipisahkan. */
  pajak: Uang;
}

/** Perolehan aset tetap (ENT-31). */
export interface PerolehanAset {
  nama: string;
  tanggalPerolehan: Date;
  jumlah: Uang;
  kodeAkun: string | null;
}

/** Satu invoice yang masih terbuka pada laporan umur piutang (ENT-32). */
export interface PiutangInvoice {
  nomorInvoice: string;
  tanggalInvoice: Date;
  jatuhTempo: Date | null;
  pelanggan: string;
  jumlah: Uang;
  sisa: Uang;
}

/** Satu tagihan yang masih terbuka pada laporan umur hutang (ENT-33). */
export interface HutangTagihan {
  nomorTagihan: string;
  pemasok: string;
  jatuhTempo: Date | null;
  jumlah: Uang;
  sisa: Uang;
}

/** Produk Jurnal (K-16: proyek di Jurnal = produk). */
export interface ProdukJurnal {
  id: string;
  nama: string;
  kategori: string | null;
}

/**
 * Satu baris buku besar akun penjualan (4-*) atau biaya (5-* kecuali 5-4*, 6-*) yang diberi tag
 * transaksi di Jurnal (US-98, K-60). `jumlah` bertanda alami: penjualan = kredit − debit (tanpa
 * PPN, karena PPN berada di akun lain), biaya = debit − kredit.
 */
export interface TransaksiBertag {
  jenis: 'penjualan' | 'biaya';
  tanggal: Date;
  kodeAkun: string;
  nomor: string;
  jumlah: Uang;
  /** Nama tag apa adanya dari Jurnal (tanpa spasi tepi), urutan sama dengan di Jurnal. */
  tags: string[];
}

export interface JurnalGateway {
  /** `mcp` untuk sumber sungguhan; tiruan juga dicatat `mcp` agar tabel `real_*` tidak berubah. */
  readonly nama: 'mcp' | 'tiruan';
  /** Melempar `JurnalTidakTersedia` bila sumber tidak dapat dijangkau. */
  periksaKetersediaan(): Promise<void>;
  daftarAkun(): Promise<AkunJurnal[]>;
  /** Realisasi akrual per akun per bulan (FR-31). Bulan 1..12 pada `tahun`. */
  labaRugiBulanan(
    tahun: number,
    dariBulan: number,
    sampaiBulan: number,
  ): Promise<RealisasiBulanan[]>;
  /** Invoice penjualan berdasarkan tanggal terbit (FR-32). */
  invoicePenjualan(dari: Date, sampai: Date): Promise<InvoicePenjualan[]>;
  /** Penerimaan pembayaran berdasarkan tanggal bayar (FR-33). */
  penerimaanPembayaran(dari: Date, sampai: Date): Promise<PenerimaanJurnal[]>;
  /** Saldo akhir bulan rekening kas/bank (FR-34). */
  saldoBank(tahun: number, dariBulan: number, sampaiBulan: number): Promise<SaldoBankBulanan[]>;
  /** Perolehan aset tetap berdasarkan tanggal perolehan (FR-35). */
  perolehanAset(dari: Date, sampai: Date): Promise<PerolehanAset[]>;
  /** Pengeluaran kas harian dari mutasi kredit akun kas/bank, tanpa pemindahan antarrekening (RUL-32). */
  pengeluaranKas(dari: Date, sampai: Date): Promise<PengeluaranKasHarian[]>;
  /** Baris penjualan dan biaya yang bertag, untuk realisasi per proyek (US-98, K-60). */
  transaksiBertag(dari: Date, sampai: Date): Promise<TransaksiBertag[]>;
  umurPiutang(tanggal: Date): Promise<PiutangInvoice[]>;
  umurHutang(tanggal: Date): Promise<HutangTagihan[]>;
  daftarProduk(): Promise<ProdukJurnal[]>;
}
