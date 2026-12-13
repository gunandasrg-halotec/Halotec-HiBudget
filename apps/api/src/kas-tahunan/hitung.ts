/**
 * Perhitungan anggaran kas tahunan (US-35, FR-14d, K-18) — RUL-07…RUL-10 SRS v1.0:
 *
 * - RUL-07 saldo awal Januari = `fiscal_year.opening_cash`; bulan berikutnya = saldo akhir
 *   bulan sebelumnya.
 * - RUL-08 penerimaan = B1 + B2 + B3.
 * - RUL-09 pengeluaran = D1 + D2 + D3 + D4.
 * - RUL-10 saldo akhir = saldo awal + penerimaan − pengeluaran (BR-06).
 *
 * Fungsi murni atas `Prisma.Decimal` agar dapat diuji satuan (SRS-T01).
 */
import { Prisma } from '@prisma/client';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export const KODE_PENERIMAAN = ['B1', 'B2', 'B3'] as const;
export const KODE_PENGELUARAN = ['D1', 'D2', 'D3', 'D4'] as const;
export const KODE_BAGIAN = [...KODE_PENERIMAAN, ...KODE_PENGELUARAN] as const;
export type KodeBagian = (typeof KODE_BAGIAN)[number];

export const nolBulan = (): D[] => Array.from({ length: 12 }, () => NOL);
export const tambahBulan = (a: D[], b: D[]): D[] => a.map((v, i) => v.add(b[i] ?? NOL));
export const jumlahDeret = (a: D[]): D => a.reduce((s, v) => s.add(v), NOL);

export interface HasilKasTahunan {
  /** RUL-07 — saldo awal tiap bulan. */
  saldoAwal: D[];
  /** RUL-08. */
  penerimaan: D[];
  /** Baris C mockup: saldo awal + penerimaan. */
  tersedia: D[];
  /** RUL-09. */
  pengeluaran: D[];
  /** Baris E mockup: penerimaan − pengeluaran. */
  surplus: D[];
  /** RUL-10 — saldo akhir tiap bulan. */
  saldoAkhir: D[];
  /** Bulan (1–12) dengan saldo akhir terendah; bulan pertama bila sama. */
  bulanTerendah: number;
}

export function hitungKasTahunan(
  saldoAwalTahun: D,
  bagian: Partial<Record<KodeBagian, D[]>>,
): HasilKasTahunan {
  const jumlah = (kode: readonly KodeBagian[]) =>
    kode.reduce((s, k) => tambahBulan(s, bagian[k] ?? nolBulan()), nolBulan());
  const penerimaan = jumlah(KODE_PENERIMAAN);
  const pengeluaran = jumlah(KODE_PENGELUARAN);

  const saldoAwal: D[] = [];
  const saldoAkhir: D[] = [];
  let saldo = saldoAwalTahun;
  for (let m = 0; m < 12; m++) {
    saldoAwal.push(saldo);
    saldo = saldo.add(penerimaan[m]!).sub(pengeluaran[m]!);
    saldoAkhir.push(saldo);
  }

  const bulanTerendah = saldoAkhir.reduce((t, v, i) => (v.lessThan(saldoAkhir[t]!) ? i : t), 0) + 1;

  return {
    saldoAwal,
    penerimaan,
    tersedia: saldoAwal.map((v, i) => v.add(penerimaan[i]!)),
    pengeluaran,
    surplus: penerimaan.map((v, i) => v.sub(pengeluaran[i]!)),
    saldoAkhir,
    bulanTerendah,
  };
}
