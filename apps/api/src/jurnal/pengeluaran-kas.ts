/**
 * RUL-32 (K-41) — pengeluaran kas dari buku besar. Fungsi murni atas `Prisma.Decimal` (SRS-T01).
 *
 * Pengeluaran kas = mutasi **kredit** akun kas dan bank (`1-11xxx`) per tanggal transaksi.
 * Pemindahan antarrekening sendiri dikeluarkan dengan memasangkan mutasi debit dan kredit yang
 * bertanggal dan bernomor transaksi sama: dalam satu (tanggal, nomor) pada akun kas/bank, jumlah
 * yang terpasang = min(Σ debit, Σ kredit) dibuang dari kedua sisi. Sisa kredit tetap pengeluaran
 * (mis. biaya admin transfer yang memakai nomor sama); sisa debit adalah penerimaan dan
 * tidak dihitung di sini.
 */
import type { BarisBukuBesar, Uang } from './tipe.js';
import { NOL } from './tipe.js';

const AWALAN_KAS_BANK = '1-11';

export interface PengeluaranKasHarian {
  tanggal: Date;
  nomor: string;
  /** Kredit kas/bank setelah pemindahan antarrekening dikeluarkan; selalu > 0. */
  jumlah: Uang;
}

export interface RincianPengeluaranKas {
  pengeluaran: PengeluaranKasHarian[];
  /** Jumlah pemindahan antarrekening yang dikeluarkan (satu sisi). */
  pemindahan: Uang;
  /** Sisa debit setelah pemasangan: seluruh penerimaan kas/bank selain pemindahan (termasuk pembayaran invoice). */
  penerimaanLain: Uang;
}

export function hitungPengeluaranKas(baris: readonly BarisBukuBesar[]): RincianPengeluaranKas {
  const kelompok = new Map<string, { tanggal: Date; nomor: string; debit: Uang; kredit: Uang }>();
  for (const b of baris) {
    if (b.transaksi === 'Saldo Awal' || !b.kodeAkun.startsWith(AWALAN_KAS_BANK)) continue;
    const kunci = `${b.tanggal.toISOString().slice(0, 10)}|${b.nomor.trim()}`;
    const k = kelompok.get(kunci) ?? {
      tanggal: b.tanggal,
      nomor: b.nomor.trim(),
      debit: NOL,
      kredit: NOL,
    };
    k.debit = k.debit.plus(b.debit);
    k.kredit = k.kredit.plus(b.kredit);
    kelompok.set(kunci, k);
  }
  const pengeluaran: PengeluaranKasHarian[] = [];
  let pemindahan = NOL;
  let penerimaanLain = NOL;
  for (const k of kelompok.values()) {
    const terpasang = k.debit.lessThan(k.kredit) ? k.debit : k.kredit;
    pemindahan = pemindahan.plus(terpasang);
    const sisaKredit = k.kredit.minus(terpasang);
    penerimaanLain = penerimaanLain.plus(k.debit.minus(terpasang));
    if (sisaKredit.greaterThan(0)) {
      pengeluaran.push({ tanggal: k.tanggal, nomor: k.nomor, jumlah: sisaKredit });
    }
  }
  pengeluaran.sort(
    (a, b) => a.tanggal.getTime() - b.tanggal.getTime() || a.nomor.localeCompare(b.nomor),
  );
  return { pengeluaran, pemindahan, penerimaanLain };
}
