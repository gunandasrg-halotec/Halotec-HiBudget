/**
 * Perhitungan anggaran kas mingguan (US-42, FR-15, FR-20, RUL-15, RUL-16, BR-06).
 * Fungsi murni atas `Prisma.Decimal` (SRS-T01).
 */
import { Prisma } from '@prisma/client';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export const MINGGU = 4;

export const nolMinggu = (): D[] => Array.from({ length: MINGGU }, () => NOL);
export const jumlahMinggu = (a: readonly D[]): D => a.reduce((s, v) => s.add(v), NOL);

/** Σ per minggu atas sekumpulan baris (masing-masing empat nilai). */
export function jumlahPerMinggu(baris: readonly (readonly D[])[]): D[] {
  return Array.from({ length: MINGGU }, (_, w) => baris.reduce((s, b) => s.add(b[w] ?? NOL), NOL));
}

export interface SaldoMinggu {
  awal: D;
  penerimaan: D;
  /** Baris C mockup: saldo awal + penerimaan. */
  tersedia: D;
  pengeluaran: D;
  akhir: D;
}

export interface HasilSaldoBulan {
  minggu: SaldoMinggu[];
  /** RUL-16 — saldo awal bulan berikutnya. */
  akhirBulan: D;
}

/**
 * RUL-15: `saldo_akhir[w] = saldo_awal[w] + penerimaan[w] − pengeluaran[w]` dan
 * `saldo_awal[w+1] = saldo_akhir[w]`; minggu 1 mulai dari `awalBulan`.
 */
export function hitungSaldoBulan(
  awalBulan: D,
  penerimaan: readonly (readonly D[])[],
  pengeluaran: readonly (readonly D[])[],
): HasilSaldoBulan {
  const tr = jumlahPerMinggu(penerimaan);
  const te = jumlahPerMinggu(pengeluaran);
  let saldo = awalBulan;
  const minggu: SaldoMinggu[] = [];
  for (let w = 0; w < MINGGU; w++) {
    const awal = saldo;
    saldo = awal.add(tr[w]!).sub(te[w]!);
    minggu.push({
      awal,
      penerimaan: tr[w]!,
      tersedia: awal.add(tr[w]!),
      pengeluaran: te[w]!,
      akhir: saldo,
    });
  }
  return { minggu, akhirBulan: saldo };
}
