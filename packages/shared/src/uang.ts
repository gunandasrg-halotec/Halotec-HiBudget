// Penyajian angka dan uang — Rupiah saja (SRS-A07, SRS-U06, SRS-U07, BR-08, K-34).
//
// Nilai uang disimpan sebagai string desimal pada JSON API (SRS-A06); modul ini hanya
// mengurus penyajian. Tidak ada aritmetika uang memakai `number` di lapisan domain.

const LOKAL = 'id-ID';

/** Format angka biasa, contoh: 1.234,5 (SRS-U06). */
export function formatAngka(nilai: number, desimal = 1): string {
  return nilai.toLocaleString(LOKAL, {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
}

/** Format rupiah penuh, contoh: Rp 1.234.567. */
export function formatRupiah(nilai: number): string {
  return `Rp ${Math.round(nilai).toLocaleString(LOKAL)}`;
}

/**
 * Format ringkas untuk layar, mengikuti mockup v1.0: nilai dalam juta rupiah,
 * beralih ke miliar bila ≥ 1.000 juta (SRS-U07).
 */
export function formatJuta(juta: number): string {
  if (Math.abs(juta) >= 1000) {
    return `${(juta / 1000).toLocaleString(LOKAL, { maximumFractionDigits: 2 })} M`;
  }
  return `${Math.round(juta).toLocaleString(LOKAL)} jt`;
}

/** Format persen, contoh: 72,4%. */
export function formatPersen(rasio: number): string {
  return `${(rasio * 100).toLocaleString(LOKAL, { maximumFractionDigits: 1 })}%`;
}

/** Nama bulan panjang Januari–Desember (indeks 0–11). */
export const BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

/** Nama bulan pendek seperti pada tabel mockup (indeks 0–11). */
export const BULAN_PENDEK = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;
