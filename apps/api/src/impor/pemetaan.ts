/**
 * US-64 — pemetaan kolom berkas CSV buku besar (FR-36a langkah 3, SRS-I07).
 *
 * Kepala kolom ekspor Jurnal bisa berubah; pemetaan mencocokkan kepala kolom berkas dengan
 * kolom yang dibutuhkan HiBudget. `deteksiPemetaan` menebak dari nama kolom (dan isi contoh
 * untuk kolom akun gabungan `(1-11200) Nama`), `periksaPemetaan` memastikan pemetaan utuh
 * terhadap kepala kolom berkas.
 */
import { z } from 'zod';
import {
  PEMETAAN_JURNAL,
  uraiKodeAkun,
  type FormatAngka,
  type FormatTanggal,
  type PemetaanKolom,
} from '../jurnal/pengurai-buku-besar.js';

export type { PemetaanKolom } from '../jurnal/pengurai-buku-besar.js';

const namaKolom = z.string().trim().min(1).max(200).nullable();

export const skemaPemetaan = z.object({
  akun: namaKolom,
  kodeAkun: namaKolom,
  namaAkun: namaKolom,
  tanggal: namaKolom,
  transaksi: namaKolom,
  nomor: namaKolom,
  keterangan: namaKolom,
  debit: namaKolom,
  kredit: namaKolom,
  saldo: namaKolom,
  produk: namaKolom,
  tags: namaKolom,
  formatTanggal: z.enum(['dd/mm/yyyy', 'dd-mm-yyyy', 'yyyy-mm-dd']),
  formatAngka: z.enum(['titik', 'koma']),
});

/** Kolom wajib dan nama tampilannya (untuk pesan galat). */
export const KOLOM_PEMETAAN: {
  kunci: keyof PemetaanKolom;
  label: string;
  wajib: boolean;
  keterangan: string;
}[] = [
  {
    kunci: 'akun',
    label: 'Akun (kode + nama)',
    wajib: false,
    keterangan: 'Kolom gabungan `(1-11200) Nama akun`',
  },
  {
    kunci: 'kodeAkun',
    label: 'Kode akun',
    wajib: false,
    keterangan: 'Bila kode dan nama akun terpisah',
  },
  {
    kunci: 'namaAkun',
    label: 'Nama akun',
    wajib: false,
    keterangan: 'Bila kode dan nama akun terpisah',
  },
  { kunci: 'tanggal', label: 'Tanggal', wajib: true, keterangan: 'Tanggal transaksi' },
  {
    kunci: 'transaksi',
    label: 'Jenis transaksi',
    wajib: false,
    keterangan: 'Mis. Sales Invoice, Receive Payment, Saldo Awal',
  },
  { kunci: 'nomor', label: 'No. transaksi', wajib: false, keterangan: 'Nomor transaksi/invoice' },
  { kunci: 'keterangan', label: 'Keterangan', wajib: false, keterangan: 'Uraian baris' },
  { kunci: 'debit', label: 'Debit', wajib: true, keterangan: 'Nilai debit' },
  { kunci: 'kredit', label: 'Kredit', wajib: true, keterangan: 'Nilai kredit' },
  {
    kunci: 'saldo',
    label: 'Saldo',
    wajib: false,
    keterangan: 'Saldo berjalan; diperlukan untuk saldo bank',
  },
  { kunci: 'produk', label: 'Produk/Proyek', wajib: false, keterangan: 'Bila ada pada berkas' },
  { kunci: 'tags', label: 'Tag/Lokasi', wajib: false, keterangan: 'Bila ada pada berkas' },
];

const ALIAS: Partial<Record<keyof PemetaanKolom, string[]>> = {
  kodeAkun: ['kodeakun', 'accountcode', 'kodeperkiraan', 'coa', 'kode'],
  namaAkun: ['namaakun', 'accountname', 'namaperkiraan'],
  akun: ['namaakun', 'akun', 'account', 'accountname', 'perkiraan'],
  tanggal: ['tanggal', 'tgl', 'date', 'tanggaltransaksi'],
  transaksi: ['transaksi', 'jenistransaksi', 'transaction', 'transactiontype', 'tipe'],
  nomor: ['nomor', 'notransaksi', 'nomortransaksi', 'number', 'transactionno', 'ref', 'referensi'],
  keterangan: ['keterangan', 'deskripsi', 'description', 'memo', 'uraian'],
  debit: ['debit', 'debet'],
  kredit: ['kredit', 'credit'],
  saldo: ['saldo', 'balance'],
  produk: ['produk', 'proyek', 'product', 'project', 'produkproyek'],
  tags: ['tags', 'tag', 'lokasi', 'taglokasi'],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function cari(kolom: string[], alias: string[], dipakai: Set<string>): string | null {
  for (const a of alias) {
    const ketemu = kolom.find((k) => !dipakai.has(k) && norm(k) === a);
    if (ketemu) return ketemu;
  }
  return null;
}

/** Menebak format tanggal dari contoh nilai. */
function tebakFormatTanggal(contoh: string[]): FormatTanggal {
  const s = contoh.find((x) => x.trim() !== '')?.trim() ?? '';
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) return 'yyyy-mm-dd';
  if (/^\d{1,2}-\d{1,2}-\d{4}/.test(s)) return 'dd-mm-yyyy';
  return 'dd/mm/yyyy';
}

/** Menebak format angka: bila ada koma desimal (`1.234,56` atau `12,5`) → `koma`. */
function tebakFormatAngka(contoh: string[]): FormatAngka {
  for (const x of contoh) {
    const s = x.trim();
    if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(s) || /^-?\d+,\d+$/.test(s)) return 'koma';
  }
  return 'titik';
}

/** Menebak pemetaan dari kepala kolom dan beberapa baris contoh. */
export function deteksiPemetaan(kolom: string[], contoh: string[][]): PemetaanKolom {
  const nilaiKolom = (nama: string | null): string[] => {
    const i = nama === null ? -1 : kolom.indexOf(nama);
    return i < 0 ? [] : contoh.map((r) => r[i] ?? '');
  };
  const dipakai = new Set<string>();
  const ambil = (kunci: keyof PemetaanKolom): string | null => {
    const k = cari(kolom, ALIAS[kunci] ?? [], dipakai);
    if (k) dipakai.add(k);
    return k;
  };

  // Akun: kolom gabungan bila isinya berpola `(kode) nama`; selain itu kode + nama terpisah.
  let akun: string | null = null;
  let kodeAkun: string | null = null;
  let namaAkun: string | null = null;
  const kandidat = cari(kolom, ALIAS.akun ?? [], new Set());
  if (kandidat && nilaiKolom(kandidat).some((v) => uraiKodeAkun(v) !== null)) {
    akun = kandidat;
    dipakai.add(kandidat);
  } else {
    kodeAkun = ambil('kodeAkun');
    namaAkun = ambil('namaAkun');
    if (!kodeAkun && kandidat) akun = kandidat; // belum terbukti berpola; biarkan pengguna memeriksa
    if (akun) dipakai.add(akun);
  }

  const tanggal = ambil('tanggal');
  return {
    akun,
    kodeAkun,
    namaAkun,
    tanggal,
    transaksi: ambil('transaksi'),
    nomor: ambil('nomor'),
    keterangan: ambil('keterangan'),
    debit: ambil('debit'),
    kredit: ambil('kredit'),
    saldo: ambil('saldo'),
    produk: ambil('produk'),
    tags: ambil('tags'),
    formatTanggal: tebakFormatTanggal(nilaiKolom(tanggal)),
    formatAngka: tebakFormatAngka([
      ...nilaiKolom(ambilNama(kolom, 'debit')),
      ...nilaiKolom(ambilNama(kolom, 'kredit')),
    ]),
  };
}

function ambilNama(kolom: string[], kunci: 'debit' | 'kredit'): string | null {
  return cari(kolom, ALIAS[kunci] ?? [], new Set());
}

/** Masalah pemetaan terhadap kepala kolom berkas; kosong = pemetaan utuh. */
export function periksaPemetaan(peta: PemetaanKolom, kolom: string[]): string[] {
  const masalah: string[] = [];
  for (const k of KOLOM_PEMETAAN) {
    const nilai = peta[k.kunci] as string | null;
    if (nilai !== null && !kolom.includes(nilai)) {
      masalah.push(`Kolom "${nilai}" untuk ${k.label} tidak ada pada berkas.`);
    }
  }
  if (peta.kodeAkun === null && peta.akun === null) {
    masalah.push('Kolom akun belum dipetakan: pilih kolom akun gabungan atau kolom kode akun.');
  }
  for (const k of KOLOM_PEMETAAN.filter((x) => x.wajib)) {
    if (peta[k.kunci] === null) masalah.push(`Kolom ${k.label} wajib dipetakan.`);
  }
  return masalah;
}

/** Apakah dua pemetaan sama (mengabaikan kunci yang tidak relevan). */
export function pemetaanSama(a: PemetaanKolom, b: PemetaanKolom): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export { PEMETAAN_JURNAL };
