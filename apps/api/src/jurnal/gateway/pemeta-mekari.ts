// US-77 — pemetaan jawaban tool mekari-halotec ke tipe domain (SRS-I01, SRS-I06).
//
// Fungsi murni: tidak memanggil jaringan. Bentuk jawaban Mekari hanya dikenal di berkas ini
// dan `mcp.ts`. Uang selalu `Decimal` (SRS-A06); tanggal tengah hari UTC seperti pembaca CSV.
import type { PengeluaranKasHarian } from '../pengeluaran-kas.js';
import { hitungPengeluaranKas } from '../pengeluaran-kas.js';
import {
  akunLabaRugi,
  bersaldoKredit,
  normalkanNomorInvoice,
  uraiKodeAkun,
  uraiTanggal,
} from '../pengurai-buku-besar.js';
import {
  NOL,
  Uang,
  type BarisBukuBesar,
  type PenerimaanJurnal,
  type RealisasiBulanan,
  type SaldoBankBulanan,
} from '../tipe.js';
import type {
  HutangTagihan,
  InvoicePenjualan,
  PerolehanAset,
  PiutangInvoice,
  TransaksiBertag,
} from './antarmuka.js';

const AWALAN_KAS_BANK = '1-11';

// ── Bentuk jawaban Mekari (hanya kolom yang dipakai) ──────────────────────────

export interface JawabanBukuBesar {
  general_ledger?: {
    report?: {
      accounts?: {
        subheader: string;
        content?: {
          transaction: {
            date: string;
            transaction_type: string;
            number: string | null;
            description: string | null;
            debit_raw: number;
            credit_raw: number;
            balance_raw: number;
            tags: string | null;
          };
        }[];
      }[];
    };
  };
}

export interface InvoiceMekari {
  transaction_no: string;
  transaction_date: string;
  due_date: string | null;
  status: string;
  deleted_at?: string | null;
  original_amount: string | number;
  remaining: string | number;
  /** Porsi pajak (PPN) pada total invoice; `original_amount` = subtotal + `tax_amount`. */
  tax_amount?: string | number | null;
  person?: { display_name?: string | null } | null;
  transaction_lines_attributes?: {
    amount: string | number;
    product?: { id: number; name: string } | null;
  }[];
}

export interface ProdukPendapatan {
  id: number;
  sell_account?: { number?: string | null } | null;
}

export interface PembayaranMekari {
  status: string;
  deleted_at?: string | null;
  is_draft?: boolean;
  transaction_date: string;
  deposit_to?: { name?: string | null } | null;
  records?: { amount: string | number; transaction_type?: string; transaction_no: string }[];
}

export interface AsetMekari {
  name: string;
  acquisition_cost: string | number;
  acquisition_date: string;
}

export interface TagihanMekari {
  transaction_no: string;
  due_date: string | null;
  status: string;
  deleted_at?: string | null;
  original_amount: string | number;
  remaining: string | number;
  person?: { display_name?: string | null } | null;
}

const uang = (n: string | number | null | undefined): Uang => new Uang(String(n ?? 0));
/** Angka mentah buku besar kadang membawa derau pecahan (mis. 7082228.799999997): rupiah dibulatkan ke sen. */
const sen = (n: number): Uang => uang(n).toDecimalPlaces(2);

/** `dd/mm/yyyy` untuk parameter tanggal tool Mekari. */
export function formatTanggalMekari(t: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(t.getUTCDate())}/${p(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`;
}

export const tanggalDalam = (t: Date, dari: Date, sampai: Date): boolean =>
  t >= dari && t <= sampai;

// ── Buku besar → laba rugi, saldo bank, pengeluaran kas ───────────────────────

/** Satu halaman buku besar Mekari menjadi baris yang sama dengan hasil pembaca CSV. */
export function barisDariBukuBesar(data: JawabanBukuBesar): BarisBukuBesar[] {
  const hasil: BarisBukuBesar[] = [];
  for (const akun of data.general_ledger?.report?.accounts ?? []) {
    const k = uraiKodeAkun(akun.subheader);
    if (!k) continue;
    for (const { transaction: t } of akun.content ?? []) {
      hasil.push({
        kodeAkun: k.kode,
        namaAkun: k.nama,
        tanggal: uraiTanggal(t.date),
        transaksi: t.transaction_type.trim(),
        nomor: (t.number ?? '').trim(),
        keterangan: (t.description ?? '').trim(),
        debit: sen(t.debit_raw),
        kredit: sen(t.credit_raw),
        saldo: sen(t.balance_raw),
        tags: (t.tags ?? '').trim(),
        produk: '',
      });
    }
  }
  return hasil;
}

/** Realisasi akrual per akun laba rugi pada satu bulan (FR-31), tanda alami tiap jenis akun. */
export function labaRugiDariBaris(baris: readonly BarisBukuBesar[]): RealisasiBulanan[] {
  const total = new Map<string, { kodeAkun: string; bulan: number; jumlah: Uang }>();
  for (const b of baris) {
    if (!akunLabaRugi(b.kodeAkun)) continue;
    const bulan = b.tanggal.getUTCMonth() + 1;
    const kunci = `${b.kodeAkun}|${bulan}`;
    const tambahan = bersaldoKredit(b.kodeAkun) ? b.kredit.minus(b.debit) : b.debit.minus(b.kredit);
    const ada = total.get(kunci) ?? { kodeAkun: b.kodeAkun, bulan, jumlah: NOL };
    ada.jumlah = ada.jumlah.plus(tambahan);
    total.set(kunci, ada);
  }
  return [...total.values()];
}

/** Saldo akhir bulan tiap rekening kas/bank yang bergerak: saldo baris terakhir (FR-34). */
export function saldoBankDariBaris(baris: readonly BarisBukuBesar[]): SaldoBankBulanan[] {
  const terakhir = new Map<string, SaldoBankBulanan>();
  for (const b of baris) {
    if (!b.kodeAkun.startsWith(AWALAN_KAS_BANK)) continue;
    const bulan = b.tanggal.getUTCMonth() + 1;
    terakhir.set(`${b.kodeAkun}|${bulan}`, {
      kodeAkun: b.kodeAkun,
      namaAkun: b.namaAkun,
      bulan,
      tanggal: b.tanggal,
      saldo: b.saldo,
    });
  }
  return [...terakhir.values()];
}

export function pengeluaranKasDariBaris(baris: readonly BarisBukuBesar[]): PengeluaranKasHarian[] {
  return hitungPengeluaranKas(baris).pengeluaran;
}

/** Memecah kolom tag Jurnal ("#A, #B") menjadi nama tag; kosong bila tanpa tag. */
export function uraiTag(mentah: string | null | undefined): string[] {
  return (mentah ?? '')
    .split(/[,;]/)
    .map((t) => t.trim())
    .filter((t) => t !== '');
}

/** Akun yang dibaca untuk realisasi per proyek: penjualan 4-*, HPP 5-* (bukan 5-4*), beban 6-*. */
export function jenisAkunProyek(kode: string): 'penjualan' | 'biaya' | null {
  if (kode.startsWith('4-')) return 'penjualan';
  if (kode.startsWith('5-4')) return null;
  if (kode.startsWith('5-') || kode.startsWith('6-')) return 'biaya';
  return null;
}

/** Baris buku besar bertag pada akun penjualan/biaya (US-98). Baris tanpa tag diabaikan. */
export function transaksiBertagDariBaris(baris: readonly BarisBukuBesar[]): TransaksiBertag[] {
  const hasil: TransaksiBertag[] = [];
  for (const b of baris) {
    const jenis = jenisAkunProyek(b.kodeAkun);
    const tags = uraiTag(b.tags);
    if (!jenis || tags.length === 0) continue;
    hasil.push({
      jenis,
      tanggal: b.tanggal,
      kodeAkun: b.kodeAkun,
      nomor: b.nomor,
      jumlah: jenis === 'penjualan' ? b.kredit.minus(b.debit) : b.debit.minus(b.kredit),
      tags,
    });
  }
  return hasil;
}

// ── Invoice, penerimaan, aset, umur ───────────────────────────────────────────

const sahPenjualan = (i: { status: string; deleted_at?: string | null }) =>
  i.status === 'approved' && !i.deleted_at;

/** Membagi `total` menurut bobot; sisa pembulatan jatuh ke elemen terakhir sehingga jumlahnya tetap. */
function bagiBerbobot(total: Uang, bobot: Uang[]): Uang[] {
  const jumlahBobot = bobot.reduce((a, b) => a.plus(b), NOL);
  if (bobot.length === 0) return [];
  if (jumlahBobot.isZero()) return bobot.map((_, i) => (i === 0 ? total : NOL));
  let terpakai = NOL;
  return bobot.map((w, i) => {
    if (i === bobot.length - 1) return total.minus(terpakai);
    const bagian = total.times(w).div(jumlahBobot).toDecimalPlaces(2);
    terpakai = terpakai.plus(bagian);
    return bagian;
  });
}

/**
 * Satu `InvoicePenjualan` per baris invoice. Jumlah = total termasuk pajak (sama dengan debit
 * piutang usaha pada potret CSV), dibagi ke baris menurut nilai barisnya; `terbayar` = total − sisa.
 */
export function petakanInvoice(
  daftar: readonly InvoiceMekari[],
  akunPerProduk: ReadonlyMap<number, string | null>,
  dari: Date,
  sampai: Date,
): InvoicePenjualan[] {
  const hasil: InvoicePenjualan[] = [];
  for (const inv of daftar) {
    if (!sahPenjualan(inv)) continue;
    const tanggal = uraiTanggal(inv.transaction_date);
    if (!tanggalDalam(tanggal, dari, sampai)) continue;
    const nomor = normalkanNomorInvoice(inv.transaction_no);
    const pelanggan = inv.person?.display_name?.trim() || null;
    const total = uang(inv.original_amount);
    const terbayar = Uang.max(NOL, total.minus(uang(inv.remaining)));
    const baris = inv.transaction_lines_attributes ?? [];
    const bobot = baris.length ? baris.map((b) => uang(b.amount)) : [NOL];
    const bagianJumlah = bagiBerbobot(total, bobot);
    const bagianBayar = bagiBerbobot(terbayar, bobot);
    const pajak = Uang.min(total, Uang.max(NOL, uang(inv.tax_amount)));
    const bagianPajak = bagiBerbobot(pajak, bobot);
    bobot.forEach((_, i) => {
      const produk = baris[i]?.product ?? null;
      hasil.push({
        nomor,
        tanggalTerbit: tanggal,
        jumlah: bagianJumlah[i]!,
        terbayar: bagianBayar[i]!,
        pajak: bagianPajak[i]!,
        pelanggan,
        kodeAkun: produk ? (akunPerProduk.get(produk.id) ?? null) : null,
        produkId: produk ? String(produk.id) : null,
        produkNama: produk?.name.trim() ?? null,
      });
    });
  }
  return hasil;
}

/** Satu penerimaan per catatan alokasi ke invoice penjualan (FR-33). */
export function petakanPenerimaan(
  daftar: readonly PembayaranMekari[],
  dari: Date,
  sampai: Date,
): PenerimaanJurnal[] {
  const hasil: PenerimaanJurnal[] = [];
  for (const p of daftar) {
    if (p.status !== 'approved' || p.deleted_at || p.is_draft) continue;
    const tanggal = uraiTanggal(p.transaction_date);
    if (!tanggalDalam(tanggal, dari, sampai)) continue;
    for (const r of p.records ?? []) {
      if (r.transaction_type && r.transaction_type !== 'Sales Invoice') continue;
      hasil.push({
        tanggalBayar: tanggal,
        nomorInvoice: normalkanNomorInvoice(r.transaction_no),
        jumlah: uang(r.amount),
        rekening: p.deposit_to?.name?.trim() ?? '',
      });
    }
  }
  return hasil;
}

export function petakanAset(
  daftar: readonly AsetMekari[],
  dari: Date,
  sampai: Date,
): PerolehanAset[] {
  return daftar
    .map((a) => ({
      nama: a.name.trim(),
      tanggalPerolehan: uraiTanggal(a.acquisition_date),
      jumlah: uang(a.acquisition_cost),
      kodeAkun: null,
    }))
    .filter((a) => tanggalDalam(a.tanggalPerolehan, dari, sampai));
}

const adaTanggal = (s: string | null | undefined): Date | null => (s ? uraiTanggal(s) : null);

/** Piutang terbuka per invoice: invoice yang sisanya masih lebih dari nol (ENT-32). */
export function petakanPiutang(daftar: readonly InvoiceMekari[]): PiutangInvoice[] {
  return daftar
    .filter((i) => sahPenjualan(i) && uang(i.remaining).greaterThan(0))
    .map((i) => ({
      nomorInvoice: normalkanNomorInvoice(i.transaction_no),
      tanggalInvoice: uraiTanggal(i.transaction_date),
      jatuhTempo: adaTanggal(i.due_date),
      pelanggan: i.person?.display_name?.trim() ?? '',
      jumlah: uang(i.original_amount),
      sisa: uang(i.remaining),
    }));
}

/** Hutang terbuka per tagihan pembelian (ENT-33). */
export function petakanHutang(daftar: readonly TagihanMekari[]): HutangTagihan[] {
  return daftar
    .filter((t) => sahPenjualan(t) && uang(t.remaining).greaterThan(0))
    .map((t) => ({
      nomorTagihan: normalkanNomorInvoice(t.transaction_no),
      pemasok: t.person?.display_name?.trim() ?? '',
      jatuhTempo: adaTanggal(t.due_date),
      jumlah: uang(t.original_amount),
      sisa: uang(t.remaining),
    }));
}
