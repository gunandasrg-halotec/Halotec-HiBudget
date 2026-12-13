/**
 * Pembangkitan baris anggaran kas bulanan dari anggaran kas tahunan (US-43, RUL-14, FR-17,
 * FR-18, FR-14h, BR-13, BR-19). Fungsi murni di berkas ini; akses basis data ada di
 * `bangkit.service.ts`.
 *
 * Nilai hasil bangkitan **disalin** ke `monthly_cash_line`/`monthly_cash_amount` dan sejak itu
 * berdiri sendiri: menyunting anggaran tahunan tidak mengubah dokumen kas yang sudah dibuat.
 */
import { Prisma } from '@prisma/client';
import type { WaktuKas } from '@hibudget/shared';
import { MINGGU, nolMinggu } from './hitung.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

/**
 * RUL-04 — memecah nilai bulan menjadi empat minggu menurut waktu kas. Pergeseran bulan
 * (`nxt_*`) sudah dilakukan RUL-05 pada kas tahunan, sehingga di sini hanya minggunya yang
 * dipakai. `*_rata` dibagi rata; sisa pembulatan masuk minggu 4 supaya totalnya tetap.
 */
export function bagiKeMinggu(nilai: D, waktu: WaktuKas): D[] {
  if (waktu === 'nonkas') return nolMinggu();
  const akhiran = waktu.split('_')[1] ?? 'w2';
  const hasil = nolMinggu();
  if (akhiran === 'rata') {
    const seperempat = nilai.div(MINGGU).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
    for (let w = 0; w < MINGGU - 1; w++) hasil[w] = seperempat;
    hasil[MINGGU - 1] = nilai.sub(seperempat.mul(MINGGU - 1));
    return hasil;
  }
  const minggu = Number(akhiran.replace('w', ''));
  hasil[Math.min(Math.max(minggu, 1), MINGGU) - 1] = nilai;
  return hasil;
}

/** RUL-13 — minggu (1–4) untuk tanggal dalam bulan: 1–7, 8–14, 15–21, 22–akhir. */
export function mingguDariTanggal(tanggal: number): number {
  if (tanggal <= 7) return 1;
  if (tanggal <= 14) return 2;
  if (tanggal <= 21) return 3;
  return 4;
}

export interface BarisBangkit {
  jenis: 'penerimaan' | 'pengeluaran';
  sumber: 'anggaran' | 'jurnal' | 'manual';
  label: string;
  keterangan: string;
  cashRuleId: string | null;
  invoiceRef: string | null;
  /** Total bulan saat dibangkitkan (kolom "Dari kas tahunan"). */
  total: D;
  minggu: D[];
}

/** Baris dengan total nol tidak dibangkitkan (mockup `buildKas`: `if(amt<=0) return`). */
export const layakDibangkitkan = (b: Pick<BarisBangkit, 'total'>): boolean => !b.total.isZero();

/** RUL-18 / BR-13 — total melebihi nilai turunannya diberi penanda "di luar anggaran". */
export function melebihiTurunan(total: D, turunan: D | null): boolean {
  return turunan !== null && total.greaterThan(turunan);
}

export const jumlahBaris = (b: readonly BarisBangkit[]): D =>
  b.reduce((s, x) => s.add(x.total), NOL);
