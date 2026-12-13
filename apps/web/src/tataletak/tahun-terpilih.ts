/**
 * PB-04 — tahun anggaran yang dipilih pada bilah atas (mockup v1.0 rev. 1, `S.yr`; FR-01, K-24).
 *
 * Tanpa pemilih, layar selalu mengikuti "tahun aktif" (tahun terbaru yang belum ditutup), sehingga
 * tahun yang sudah Ditutup tidak pernah terlihat dan tombol "Buka kembali" tidak dapat dipakai.
 * Pilihan disimpan di memori peramban saja (hilang saat muat ulang atau keluar); bila tahun
 * pilihan tidak ada lagi di daftar, layar kembali ke tahun aktif.
 *
 * Seluruh layar anggaran, kas, dasbor, dan laporan memakai `useTahunTerpilih().year` sebagai
 * kunci permintaan sehingga angka satu tahun tidak pernah tampil di tahun lain.
 */
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ambilTahunAnggaran, type RingkasanTahun } from '../api';

let dipilih: number | null = null;
const pendengar = new Set<() => void>();

/** Memilih tahun; `null` mengembalikan ke tahun aktif. */
export function pilihTahun(tahun: number | null): void {
  if (dipilih === tahun) return;
  dipilih = tahun;
  pendengar.forEach((f) => f());
}

const langgan = (f: () => void) => {
  pendengar.add(f);
  return () => void pendengar.delete(f);
};

export const NAMA_STATUS_TAHUN: Record<RingkasanTahun['status'], string> = {
  penyusunan: 'Penyusunan',
  diajukan: 'Diajukan',
  berlaku: 'Berlaku',
  ditutup: 'Ditutup',
};

export interface TahunTerpilih {
  /** Tahun yang diikuti seluruh layar; `null` bila belum ada tahun anggaran sama sekali. */
  year: number | null;
  status: RingkasanTahun['status'] | null;
  /** Tahun aktif menurut API (tahun terbaru yang belum ditutup). */
  aktif: number | null;
  daftar: RingkasanTahun[];
  pilih: (tahun: number) => void;
}

export function useTahunTerpilih(): TahunTerpilih {
  const { data } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const pilihan = useSyncExternalStore(langgan, () => dipilih);
  const daftar = data?.daftar ?? [];
  const year =
    pilihan !== null && daftar.some((t) => t.year === pilihan) ? pilihan : (data?.aktif ?? null);
  return {
    year,
    status: daftar.find((t) => t.year === year)?.status ?? null,
    aktif: data?.aktif ?? null,
    daftar,
    pilih: pilihTahun,
  };
}
