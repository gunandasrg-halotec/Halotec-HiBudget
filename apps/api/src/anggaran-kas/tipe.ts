/** Bentuk jawaban API-22 `GET /cash/:year/:month` (US-42, FR-15, FR-20). Nilai string desimal. */
import type { RingkasanAnggaranKas } from './anggaran-kas.service.js';

export type SumberBarisKasBulanan = 'anggaran' | 'jurnal' | 'manual';

export interface BarisKasBulananDto {
  id: string;
  jenis: 'penerimaan' | 'pengeluaran';
  sumber: SumberBarisKasBulanan;
  label: string;
  /** Keterangan dasar (FR-19), mis. "Anggaran tahunan · Bulan berjalan · minggu 4". */
  keterangan: string | null;
  /** Kode akun terkait (pengeluaran turunan). */
  akun: string | null;
  /** Nilai empat minggu. */
  minggu: string[];
  total: string;
  /** Total bulan saat dibangkitkan dari kas tahunan (RUL-14); kosong untuk baris manual. */
  dariKasTahunan: string | null;
  /** total − dariKasTahunan (BR-13); kosong bila tidak ada pembanding. */
  selisih: string | null;
  /** RUL-17, RUL-18 — "di luar anggaran" (baris manual atau melebihi anggaran tahunan). */
  diLuarAnggaran: boolean;
  dapatDihapus: boolean;
}

export interface SaldoMingguDto {
  awal: string;
  penerimaan: string;
  tersedia: string;
  pengeluaran: string;
  akhir: string;
}

export interface RincianAnggaranKas extends RingkasanAnggaranKas {
  /** Pengguna boleh menyunting nilai dan menambah baris (peran × keadaan, K-20, K-21). */
  bolehSunting: boolean;
  saldoAwalBulan: string;
  saldoAkhirBulan: string;
  minggu: SaldoMingguDto[];
  totalPenerimaan: string;
  totalPengeluaran: string;
  /** RUL-17 — Σ baris di luar anggaran, dilaporkan terpisah (FR-21). */
  totalDiLuarAnggaran: string;
  penerimaan: BarisKasBulananDto[];
  pengeluaran: BarisKasBulananDto[];
}
