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

function uraiUang(nilai: string | undefined): Uang {
  const bersih = (nilai ?? '').trim();
  if (bersih === '') return NOL;
  return new Uang(bersih);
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

export function uraiBarisBukuBesar(isi: string): BarisBukuBesar[] {
  const rekaman = parse(isi, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    trim: false,
    relax_column_count: true,
  }) as Record<string, string>[];

  const baris: BarisBukuBesar[] = [];

  for (const r of rekaman) {
    const akun = uraiKodeAkun(r['Nama Akun'] ?? '');
    if (!akun) continue; // baris ringkasan atau kosong

    baris.push({
      kodeAkun: akun.kode,
      namaAkun: akun.nama,
      tanggal: uraiTanggal(r['Tanggal'] ?? ''),
      transaksi: (r['Transaksi'] ?? '').trim(),
      nomor: (r['Nomor'] ?? '').trim(),
      keterangan: (r['Keterangan'] ?? '').trim(),
      debit: uraiUang(r['Debit']),
      kredit: uraiUang(r['Kredit']),
      saldo: uraiUang(r['Saldo']),
      tags: (r['Tags'] ?? '').trim(),
    });
  }

  return baris;
}

export function uraiBukuBesar(isi: string): HasilUraiBukuBesar {
  const baris = uraiBarisBukuBesar(isi);
  if (baris.length === 0) throw new Error('Buku besar kosong atau formatnya tidak dikenal.');

  const akun = new Map<string, AkunJurnal>();
  const saldoAwal = new Map<string, Uang>();
  const saldoAkhir = new Map<string, Uang>();
  const realisasi = new Map<string, Uang>(); // kunci: `kode|bulan`
  const saldoBank = new Map<string, SaldoBankBulanan>(); // kunci: `kode|bulan`
  const invoice: InvoiceJurnal[] = [];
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
    invoice,
    penerimaan,
    saldoBankBulanan: [...saldoBank.values()],
    kasAwalTahun,
  };
}
