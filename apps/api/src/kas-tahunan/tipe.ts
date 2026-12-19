/** Bentuk jawaban API-18 `GET /annual/:year/cash` (US-35, FR-14d…FR-14g). */
import type { KategoriPendapatan } from '@hibudget/shared';
import type { KodeBagian } from './hitung.js';

export type SumberKas = 'anggaran' | 'jurnal' | 'manual';

export interface DeretKas {
  bulan: string[];
  total: string;
}

/** Satu baris pada bagian kas. `id` kosong = baris hasil hitung yang tidak disimpan. */
export interface BarisKas extends DeretKas {
  id: string | null;
  label: string;
  sumber: SumberKas;
  /** Teks kecil di kolom Sumber (mockup `src(s, t)`). */
  keterangan: string;
  /** Jadwalnya dapat diisi lewat API-19 (baris tersimpan pada B1, B2, B3, D1, D4). */
  dapatDiisi: boolean;
  /** Baris manual yang dapat dihapus (US-38). */
  dapatDihapus: boolean;
  refType: string | null;
  refId: string | null;
}

/** RUL-12 — rencana invoice satu kategori dibanding nilai proyek kategori itu (US-37). */
export interface RekonsiliasiKategori {
  kategori: KategoriPendapatan;
  /** Σ nilai proyek (ENT-09) kategori itu, seluruh bulan (US-86). Nama `anggaran` dipertahankan agar bentuk API tetap. */
  anggaran: string;
  /** Σ `planned_invoice.amount` kategori itu. */
  rencana: string;
  /** rencana − anggaran. */
  selisih: string;
}

/** Proyek tahun itu yang dapat dipilih untuk rencana invoice kategori (ENT-08). */
export interface PilihanProyekKas {
  /** `project_year.id`, dipakai sebagai `projectYearId` API-20. */
  id: string;
  kode: string;
  nama: string;
}

/** Sub-kelompok di dalam bagian, mis. B2 per kategori penjualan (US-37). */
export interface KelompokKas extends DeretKas {
  kunci: string;
  label: string;
  keterangan: string;
  baris: BarisKas[];
  /** Hanya pada kelompok B2 (US-37, RUL-12). */
  rekonsiliasi?: RekonsiliasiKategori;
  /** Hanya pada kelompok B2: proyek kategori itu pada tahun anggaran (US-37). */
  pilihanProyek?: PilihanProyekKas[];
}

export interface BagianKas extends DeretKas {
  kode: KodeBagian;
  label: string;
  sumber: SumberKas;
  keterangan: string;
  baris: BarisKas[];
  kelompok: KelompokKas[];
  /** Peringatan kecil pada bagian, mis. akun tanpa aturan pada D2 (RUL-06, US-40). */
  peringatan?: string[];
}

export interface KasTahunan {
  tahun: number;
  dokumen: { id: string; version: number; status: string };
  /** Pengguna boleh mengisi jadwal (SRS §6.2 "Mengisi anggaran kas tahunan", BR-02). */
  bolehIsi: boolean;
  /** Baris A — saldo awal kas Januari (RUL-07). */
  saldoAwalTahun: { nilai: string; keterangan: string };
  bagian: BagianKas[];
  saldoAwal: string[];
  penerimaan: DeretKas;
  tersedia: string[];
  pengeluaran: DeretKas;
  surplus: DeretKas;
  saldoAkhir: string[];
  saldoTerendah: { bulan: number; nilai: string };
  /** Memo bawaan ke tahun berikutnya (US-41, RUL-11); kosong sampai dihitung. */
  memo: {
    piutang: string[] | null;
    piutangAwal: string | null;
    hutang: string[] | null;
    /** BR-20 — nilai Desember memo dokumen tahun lalu (versi berlaku, selain itu terbaru). */
    bawaanTahunLalu: { piutang: string; hutang: string } | null;
  };
}
