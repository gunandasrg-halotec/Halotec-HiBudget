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

/**
 * SRS-U07 — tampilan layar dalam juta rupiah satu desimal (mockup v1.0), contoh
 * `"416666667.00"` → `"416,7"`. Penyimpanan tetap rupiah penuh dua desimal.
 */
export function formatJutaRp(rupiah: string | number): string {
  return formatAngka(Number(rupiah) / 1_000_000, 1);
}

/** Nilai rupiah sebagai isian juta tanpa pemisah ribuan, contoh `"416666667.00"` → `"416,67"`. */
export function isianJuta(rupiah: string | number): string {
  return (Number(rupiah) / 1_000_000).toLocaleString(LOKAL, {
    useGrouping: false,
    maximumFractionDigits: 2,
  });
}

/**
 * Membaca isian juta rupiah ("416,7", "416.7", "1.100,5", "-2") menjadi string desimal
 * rupiah penuh dua desimal untuk API ("416700000.00"). Aritmetika memakai BigInt agar
 * tidak ada pembulatan `number` (SRS-A06). Mengembalikan `null` bila bukan angka.
 */
export function rupiahDariJuta(teks: string): string | null {
  let s = teks.trim().replace(/\s/g, '');
  if (s === '') return '0.00';
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, '');
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const [, tanda, bulat, pecahan = ''] = m;
  // Satuan 1e-8 juta = 1 sen rupiah.
  const delapan = (pecahan + '000000000').slice(0, 9);
  let sen = BigInt(bulat!) * BigInt(100_000_000) + BigInt(delapan.slice(0, 8));
  if (Number(delapan[8]) >= 5) sen += BigInt(1);
  const teksSen = sen.toString().padStart(3, '0');
  const hasil = `${teksSen.slice(0, -2)}.${teksSen.slice(-2)}`;
  return tanda && sen !== BigInt(0) ? `-${hasil}` : hasil;
}
