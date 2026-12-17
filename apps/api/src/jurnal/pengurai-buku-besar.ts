/**
 * Pengurai buku besar Mekari Jurnal (US-68).
 *
 * Kolom berkas nyata (lihat `DOCS/data/Panduan_Ekspor_Jurnal.md`):
 *   Nama Akun · Tanggal · Transaksi · Nomor · Keterangan · Debit · Kredit · Saldo · Tags
 *
 * Temuan yang ditangani di sini:
 * - kode akun menyatu dengan namanya: `(1-11200) Bank Mandiri - Rupiah Account`,
 *   kadang dengan spasi berlebih: `(1-11160 ) Kas Relokasi Depo Lampung`;
 * - tanggal `dd/mm/yyyy`, desimal titik, pemisah koma, UTF-8;
 * - baris `Saldo Awal` bertanggal 31/12 tahun sebelumnya ikut terbawa;
 * - tidak ada kolom Produk/Proyek, dan kolom Tags tidak dapat diandalkan (K-29) —
 *   keduanya sengaja tidak dipakai;
 * - baris `Receive Payment` memuat nomor invoice pada kolom Nomor, sehingga pemisahan
 *   omzet (RUL-27, K-35) dapat dihitung dari tahun pada nomor invoice.
 *
 * Seluruh penjumlahan uang memakai Decimal (SRS-A06) — tanpa aritmetika `number`.
 */
import { parse } from 'csv-parse/sync';
import {
  AkunJurnal,
  BarisBukuBesar,
  HasilUraiBukuBesar,
  InvoiceJurnal,
  NOL,
  PenerimaanJurnal,
  RealisasiBulanan,
  SaldoBankBulanan,
  Uang,
} from './tipe.js';

const POLA_AKUN = /^\(\s*(\d-\d+)\s*\)\s*(.*)$/;
const AKUN_PIUTANG_USAHA = '1-12100';
/** PPN keluaran (VAT Collected): kredit pada transaksi `Sales Invoice` = porsi PPN invoice (US-81). */
export const AKUN_PPN_KELUARAN = '2-12100';
const AWALAN_KAS_BANK = '1-11';

/** Memisahkan `(1-11200) Bank Mandiri` menjadi kode dan nama. */
export function uraiKodeAkun(nilai: string): AkunJurnal | null {
  const cocok = POLA_AKUN.exec(nilai.trim());
  if (!cocok) return null;
  return { kode: cocok[1]!.trim(), nama: cocok[2]!.trim() };
}

/** Mengurai tanggal `dd/mm/yyyy` menjadi Date tengah hari UTC agar bebas pergeseran zona waktu. */
export function uraiTanggal(nilai: string): Date {
  const bagian = nilai.trim().split('/');
  if (bagian.length !== 3) throw new Error(`Tanggal tidak dikenal: "${nilai}"`);
  const [hari, bulan, tahun] = bagian.map((x) => Number(x));
  if (!hari || !bulan || !tahun) throw new Error(`Tanggal tidak dikenal: "${nilai}"`);
  return new Date(Date.UTC(tahun, bulan - 1, hari, 12));
}

/** Membuang awalan `NO. ` pada nomor invoice agar nomor yang sama tidak terhitung dua kali. */
export function normalkanNomorInvoice(nomor: string): string {
  return nomor.trim().replace(/^NO\.\s*/i, '');
}

/**
 * Tahun terbit invoice diambil dari nomor invoice (RUL-27). Nomor berbentuk
 * `HI.067/GA/INV/VIII/2025`; bagian terakhir adalah tahunnya.
 */
export function tahunPadaNomorInvoice(nomor: string): number | null {
  const cocok = /(\d{4})\s*$/.exec(normalkanNomorInvoice(nomor));
  return cocok ? Number(cocok[1]) : null;
}

/** Jenis akun menurut digit pertama kode, mengikuti COA Mekari Jurnal (PRD §6). */
export function jenisAkun(kode: string): string {
  switch (kode[0]) {
    case '1':
      return 'asset';
    case '2':
      return 'liability';
    case '3':
      return 'equity';
    case '4':
      return 'revenue';
    case '5':
      return 'cogs';
    case '6':
      return 'opex';
    case '8':
      return 'other_income';
    case '9':
      return 'other_expense';
    default:
      return 'other_expense';
  }
}

/** Akun laba rugi: nilainya masuk `real_account_month` (ENT-27). */
export function akunLabaRugi(kode: string): boolean {
  return ['4', '5', '6', '8', '9'].includes(kode[0] ?? '');
}

/**
 * Akun bersaldo kredit normal: kewajiban (2-), ekuitas (3-), pendapatan (4-),
 * dan pendapatan lain (8-). Saldonya dihitung `kredit − debit` sehingga nilainya
 * positif pada penyajian Jurnal — sama dengan neraca dan laporan laba rugi.
 */
export function bersaldoKredit(kode: string): boolean {
  return ['2', '3', '4', '8'].includes(kode[0] ?? '');
}

/**
 * Pemetaan kolom berkas buku besar (US-64, FR-36a). Nilai kolom berupa nama kepala kolom
 * pada berkas; `null` = tidak dipakai. Ekspor Jurnal baku memakai `PEMETAAN_JURNAL`.
 */
export type FormatTanggal = 'dd/mm/yyyy' | 'dd-mm-yyyy' | 'yyyy-mm-dd';
export type FormatAngka = 'titik' | 'koma';

export interface PemetaanKolom {
  /** Kolom gabungan `(1-11200) Nama akun`; dipakai bila `kodeAkun` kosong. */
  akun: string | null;
  kodeAkun: string | null;
  namaAkun: string | null;
  tanggal: string | null;
  transaksi: string | null;
  nomor: string | null;
  keterangan: string | null;
  debit: string | null;
  kredit: string | null;
  saldo: string | null;
  produk: string | null;
  tags: string | null;
  formatTanggal: FormatTanggal;
  /** `titik` = `1234.56` (ekspor Jurnal); `koma` = `1.234,56`. */
  formatAngka: FormatAngka;
}

export const PEMETAAN_JURNAL: PemetaanKolom = {
  akun: 'Nama Akun',
  kodeAkun: null,
  namaAkun: null,
  tanggal: 'Tanggal',
  transaksi: 'Transaksi',
  nomor: 'Nomor',
  keterangan: 'Keterangan',
  debit: 'Debit',
  kredit: 'Kredit',
  saldo: 'Saldo',
  produk: null,
  tags: 'Tags',
  formatTanggal: 'dd/mm/yyyy',
  formatAngka: 'titik',
};

export interface GalatBaris {
  /** Nomor baris data (baris pertama setelah kepala = 1). */
  baris: number;
  pesan: string;
}

export interface HasilUraiBaris {
  baris: BarisBukuBesar[];
  galat: GalatBaris[];
  /** Baris tanpa kode akun yang dapat dibaca (mis. baris ringkasan); tidak dihitung galat. */
  dilewati: number;
}

/** Mengurai tanggal menurut `format`; Date tengah hari UTC. */
export function uraiTanggalFormat(nilai: string, format: FormatTanggal): Date {
  const bersih = nilai.trim();
  const pemisah = format === 'dd/mm/yyyy' ? '/' : '-';
  const bagian = bersih.split(pemisah).map((x) => x.trim());
  if (bagian.length !== 3 || bagian.some((x) => !/^\d+$/.test(x))) {
    throw new Error(`Tanggal tidak dikenal: "${nilai}"`);
  }
  const [a, b, c] = bagian.map(Number) as [number, number, number];
  const [hari, bulan, tahun] = format === 'yyyy-mm-dd' ? [c, b, a] : [a, b, c];
  const tgl = new Date(Date.UTC(tahun, bulan - 1, hari, 12));
  if (
    tgl.getUTCFullYear() !== tahun ||
    tgl.getUTCMonth() !== bulan - 1 ||
    tgl.getUTCDate() !== hari ||
    tahun < 1900
  ) {
    throw new Error(`Tanggal tidak dikenal: "${nilai}"`);
  }
  return tgl;
}

/** Mengurai angka menurut `format`; kosong = 0. Melempar bila bukan angka. */
export function uraiUangFormat(nilai: string | undefined, format: FormatAngka): Uang {
  let bersih = (nilai ?? '').trim().replace(/\s/g, '');
  if (bersih === '') return NOL;
  if (format === 'koma') bersih = bersih.replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(bersih)) throw new Error(`Angka tidak dikenal: "${nilai}"`);
  return new Uang(bersih);
}

/** Membaca berkas CSV mentah menjadi kepala kolom dan baris (pemisah koma, titik koma, atau tab). */
export function bacaCsvMentah(isi: string): { kolom: string[]; rekaman: string[][] } {
  const barisPertama = isi.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? '';
  const hitung = (c: string) => barisPertama.split(c).length - 1;
  const pemisah = [',', ';', '\t'].sort((x, y) => hitung(y) - hitung(x))[0]!;
  const semua = parse(isi, {
    columns: false,
    skip_empty_lines: true,
    bom: true,
    trim: false,
    relax_column_count: true,
    delimiter: pemisah,
  }) as string[][];
  const [kepala, ...rekaman] = semua;
  return { kolom: (kepala ?? []).map((k) => k.trim()), rekaman };
}

/** Mengurai buku besar memakai pemetaan kolom; galat per baris dikumpulkan, tidak dilempar. */
export function uraiBarisDenganPemetaan(isi: string, peta: PemetaanKolom): HasilUraiBaris {
  const { kolom, rekaman } = bacaCsvMentah(isi);
  const indeks = (nama: string | null): number => (nama === null ? -1 : kolom.indexOf(nama));
  const ambil = (r: string[], i: number): string => (i >= 0 ? (r[i] ?? '') : '');
  const ix = {
    akun: indeks(peta.akun),
    kode: indeks(peta.kodeAkun),
    nama: indeks(peta.namaAkun),
    tanggal: indeks(peta.tanggal),
    transaksi: indeks(peta.transaksi),
    nomor: indeks(peta.nomor),
    keterangan: indeks(peta.keterangan),
    debit: indeks(peta.debit),
    kredit: indeks(peta.kredit),
    saldo: indeks(peta.saldo),
    produk: indeks(peta.produk),
    tags: indeks(peta.tags),
  };

  const baris: BarisBukuBesar[] = [];
  const galat: GalatBaris[] = [];
  let dilewati = 0;

  rekaman.forEach((r, i) => {
    let akun: AkunJurnal | null;
    if (ix.kode >= 0) {
      const kode = ambil(r, ix.kode).trim();
      akun = /^\d-\d+$/.test(kode) ? { kode, nama: ambil(r, ix.nama).trim() } : null;
    } else {
      akun = uraiKodeAkun(ambil(r, ix.akun));
    }
    if (!akun) {
      dilewati++;
      return;
    }
    try {
      baris.push({
        kodeAkun: akun.kode,
        namaAkun: akun.nama,
        tanggal: uraiTanggalFormat(ambil(r, ix.tanggal), peta.formatTanggal),
        transaksi: ambil(r, ix.transaksi).trim(),
        nomor: ambil(r, ix.nomor).trim(),
        keterangan: ambil(r, ix.keterangan).trim(),
        debit: uraiUangFormat(ambil(r, ix.debit), peta.formatAngka),
        kredit: uraiUangFormat(ambil(r, ix.kredit), peta.formatAngka),
        saldo: uraiUangFormat(ambil(r, ix.saldo), peta.formatAngka),
        tags: ambil(r, ix.tags).trim(),
        produk: ambil(r, ix.produk).trim(),
      });
    } catch (e) {
      galat.push({ baris: i + 1, pesan: e instanceof Error ? e.message : String(e) });
    }
  });
  return { baris, galat, dilewati };
}

export function uraiBarisBukuBesar(isi: string): BarisBukuBesar[] {
  const hasil = uraiBarisDenganPemetaan(isi, PEMETAAN_JURNAL);
  if (hasil.galat.length > 0) {
    throw new Error(`Baris ${hasil.galat[0]!.baris}: ${hasil.galat[0]!.pesan}`);
  }
  return hasil.baris;
}

export function uraiBukuBesar(isi: string): HasilUraiBukuBesar {
  return agregasiBukuBesar(uraiBarisBukuBesar(isi));
}

/** Meringkas baris buku besar menjadi realisasi, invoice, penerimaan, saldo bank (SRS-T04). */
export function agregasiBukuBesar(baris: BarisBukuBesar[]): HasilUraiBukuBesar {
  if (baris.length === 0) throw new Error('Buku besar kosong atau formatnya tidak dikenal.');

  const akun = new Map<string, AkunJurnal>();
  const saldoAwal = new Map<string, Uang>();
  const saldoAkhir = new Map<string, Uang>();
  const realisasi = new Map<string, Uang>(); // kunci: `kode|bulan`
  const saldoBank = new Map<string, SaldoBankBulanan>(); // kunci: `kode|bulan`
  const invoice: InvoiceJurnal[] = [];
  const ppnPerInvoice = new Map<string, Uang>();
  let adaAkunPpnKeluaran = false;
  const penerimaan: PenerimaanJurnal[] = [];

  let totalDebit = NOL;
  let totalKredit = NOL;
  let palingAwal = baris[0]!.tanggal;
  let palingAkhir = baris[0]!.tanggal;

  // Tahun buku = tahun dengan baris transaksi terbanyak (baris saldo awal bertahun sebelumnya).
  const hitungTahun = new Map<number, number>();
  for (const b of baris) {
    if (b.transaksi !== 'Saldo Awal') {
      const t = b.tanggal.getUTCFullYear();
      hitungTahun.set(t, (hitungTahun.get(t) ?? 0) + 1);
    }
  }
  const tahun = [...hitungTahun.entries()].sort((a, b) => b[1] - a[1])[0]![0];

  for (const b of baris) {
    akun.set(b.kodeAkun, { kode: b.kodeAkun, nama: b.namaAkun });

    if (b.tanggal < palingAwal) palingAwal = b.tanggal;
    if (b.tanggal > palingAkhir) palingAkhir = b.tanggal;

    if (b.transaksi === 'Saldo Awal') {
      saldoAwal.set(b.kodeAkun, b.saldo);
      saldoAkhir.set(b.kodeAkun, b.saldo);
      continue;
    }

    totalDebit = totalDebit.plus(b.debit);
    totalKredit = totalKredit.plus(b.kredit);

    // Saldo berjalan memakai tanda alami tiap jenis akun, sehingga hasilnya sama
    // dengan penyajian neraca Jurnal (aset debit positif, kewajiban kredit positif).
    const sebelumnya = saldoAkhir.get(b.kodeAkun) ?? NOL;
    const perubahan = bersaldoKredit(b.kodeAkun)
      ? b.kredit.minus(b.debit)
      : b.debit.minus(b.kredit);
    const sesudah = sebelumnya.plus(perubahan);
    saldoAkhir.set(b.kodeAkun, sesudah);

    const bulan = b.tanggal.getUTCMonth() + 1;

    if (akunLabaRugi(b.kodeAkun)) {
      const kunci = `${b.kodeAkun}|${bulan}`;
      const tambahan = bersaldoKredit(b.kodeAkun)
        ? b.kredit.minus(b.debit)
        : b.debit.minus(b.kredit);
      realisasi.set(kunci, (realisasi.get(kunci) ?? NOL).plus(tambahan));
    }

    if (b.kodeAkun.startsWith(AWALAN_KAS_BANK)) {
      saldoBank.set(`${b.kodeAkun}|${bulan}`, {
        kodeAkun: b.kodeAkun,
        namaAkun: b.namaAkun,
        bulan,
        tanggal: b.tanggal,
        saldo: sesudah,
      });

      if (b.transaksi === 'Receive Payment' && b.debit.greaterThan(0)) {
        penerimaan.push({
          tanggalBayar: b.tanggal,
          nomorInvoice: normalkanNomorInvoice(b.nomor),
          jumlah: b.debit,
          rekening: b.namaAkun,
        });
      }
    }

    // PPN keluaran: kredit akun 2-12100 pada transaksi Sales Invoice, dikelompokkan menurut nomor.
    if (b.kodeAkun === AKUN_PPN_KELUARAN) {
      adaAkunPpnKeluaran = true;
      if (b.transaksi === 'Sales Invoice') {
        const nomor = normalkanNomorInvoice(b.nomor);
        ppnPerInvoice.set(nomor, (ppnPerInvoice.get(nomor) ?? NOL).plus(b.kredit).minus(b.debit));
      }
    }

    // Invoice penjualan terbaca dari sisi debit akun piutang usaha.
    // Ekspor ini tidak memuat pelanggan maupun produk/proyek (RSK-02).
    if (
      b.kodeAkun === AKUN_PIUTANG_USAHA &&
      b.transaksi === 'Sales Invoice' &&
      b.debit.greaterThan(0)
    ) {
      invoice.push({
        nomor: normalkanNomorInvoice(b.nomor),
        tanggalTerbit: b.tanggal,
        jumlah: b.debit,
      });
    }
  }

  let kasAwalTahun = NOL;
  for (const [kode, nilai] of saldoAwal) {
    if (kode.startsWith(AWALAN_KAS_BANK)) kasAwalTahun = kasAwalTahun.plus(nilai);
  }

  const realisasiBulanan: RealisasiBulanan[] = [...realisasi.entries()].map(([kunci, jumlah]) => {
    const [kodeAkun, bulan] = kunci.split('|');
    return { kodeAkun: kodeAkun!, bulan: Number(bulan), jumlah };
  });

  return {
    periodeDari: palingAwal,
    periodeSampai: palingAkhir,
    tahun,
    jumlahBaris: baris.length,
    akun: [...akun.values()].sort((a, b) => a.kode.localeCompare(b.kode)),
    totalDebit,
    totalKredit,
    saldoAwal,
    saldoAkhir,
    realisasiBulanan,
    invoice: invoice.map((i) => ({
      ...i,
      pajak: adaAkunPpnKeluaran ? Uang.min(i.jumlah, ppnPerInvoice.get(i.nomor) ?? NOL) : null,
    })),
    adaAkunPpnKeluaran,
    penerimaan,
    saldoBankBulanan: [...saldoBank.values()],
    kasAwalTahun,
  };
}
