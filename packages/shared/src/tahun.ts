// Tahun anggaran (ENT-04, FR-01, US-13).
import { z } from 'zod';

/** Siklus hidup tahun anggaran (FR-01): Penyusunan → Diajukan → Berlaku → Ditutup. */
export const STATUS_TAHUN_ANGGARAN = ['penyusunan', 'diajukan', 'berlaku', 'ditutup'] as const;
export type StatusTahunAnggaran = (typeof STATUS_TAHUN_ANGGARAN)[number];
export const skemaStatusTahunAnggaran = z.enum(STATUS_TAHUN_ANGGARAN);

export const NAMA_STATUS_TAHUN: Record<StatusTahunAnggaran, string> = {
  penyusunan: 'Penyusunan',
  diajukan: 'Diajukan',
  berlaku: 'Berlaku',
  ditutup: 'Ditutup',
};

/** Batas tahun yang masuk akal untuk aplikasi ini. */
export const TAHUN_MINIMUM = 2020;
export const TAHUN_MAKSIMUM = 2100;

/**
 * "Satu tahun aktif" (US-13): tahun yang tampil di bilah atas dan dibuka bawaan oleh
 * layar anggaran. Yaitu tahun **terbaru yang belum ditutup**; bila semuanya sudah ditutup,
 * tahun terbaru. Tidak disimpan sebagai kolom agar tidak pernah ada dua tahun aktif.
 */
export function tahunAktif(
  daftar: readonly { year: number; status: StatusTahunAnggaran }[],
): number | null {
  if (daftar.length === 0) return null;
  const urut = [...daftar].sort((a, b) => b.year - a.year);
  return (urut.find((t) => t.status !== 'ditutup') ?? urut[0])!.year;
}
