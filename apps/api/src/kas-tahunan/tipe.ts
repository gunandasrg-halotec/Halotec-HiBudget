/** Bentuk jawaban API-18 `GET /annual/:year/cash` (US-35, FR-14d…FR-14g). */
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

/** Sub-kelompok di dalam bagian, mis. B2 per kategori pendapatan (US-37). */
export interface KelompokKas extends DeretKas {
  kunci: string;
  label: string;
  keterangan: string;
  baris: BarisKas[];
}

export interface BagianKas extends DeretKas {
  kode: KodeBagian;
  label: string;
  sumber: SumberKas;
  keterangan: string;
  baris: BarisKas[];
  kelompok: KelompokKas[];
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
  memo: { piutang: string[] | null; piutangAwal: string | null; hutang: string[] | null };
}
