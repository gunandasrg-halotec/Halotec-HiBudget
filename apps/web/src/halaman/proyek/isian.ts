/** Pembantu isian bulanan proyek (US-93): dua belas bulan ↔ teks isian rupiah. */
import { akunHppProyek, hitungMargin, isianRupiah, rupiahDariIsian } from '@hibudget/shared';
import type { RingkasanAkun } from '../../api';

export const BULAN_KOSONG = (): string[] => Array.from({ length: 12 }, () => '');

/** Hanya akun HPP yang boleh dianggarkan per proyek (5-xxxxx selain kelompok 5-40000). */
export const akunHppBolehProyek = (akun: RingkasanAkun[]): RingkasanAkun[] =>
  akun.filter((a) => akunHppProyek({ code: a.code, type: a.type }));

export const bulanKeIsian = (bulan: string[]): string[] =>
  bulan.map((v) => (Number(v) === 0 ? '' : isianRupiah(v)));

/**
 * Isian → dua belas string desimal. Bulan yang isinya tidak disentuh dikirim apa adanya (`asli`),
 * agar pembulatan isian tidak mengubahnya. `null` bila ada isian tidak sah atau negatif.
 */
export function isianKeBulan(isian: string[], asli?: string[]): string[] | null {
  const hasil: string[] = [];
  for (let i = 0; i < 12; i++) {
    const v = isian[i] ?? '';
    if (asli && v === (Number(asli[i]) === 0 ? '' : isianRupiah(asli[i] ?? 0))) {
      hasil.push(asli[i] ?? '0.00');
      continue;
    }
    const d = rupiahDariIsian(v);
    if (d === null || d.startsWith('-')) return null;
    hasil.push(d);
  }
  return hasil;
}

export const kosong = (isian: string[]) => isian.every((v) => v.trim() === '');

/** Jumlah isian (untuk pratinjau total/margin; bukan nilai yang disimpan). */
export function jumlahIsian(isian: string[]): number {
  return isian.reduce((t, v) => t + Number(rupiahDariIsian(v) ?? 0), 0);
}

export function marginPratinjau(nilai: number, hpp: number) {
  return hitungMargin(nilai.toFixed(2), hpp.toFixed(2));
}
