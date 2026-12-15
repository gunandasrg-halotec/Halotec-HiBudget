/**
 * Uji rekonsiliasi berkas ekspor Jurnal nyata (SRS-T04, kriteria penerimaan US-68).
 *
 * Tiga pemeriksaan yang diwajibkan:
 *  1. total debit = total kredit = Rp 100.628.743.657,6;
 *  2. saldo kas dan piutang hasil urai cocok dengan `jurnal_balance_sheet_2026-11-30.csv`;
 *  3. piutang per pelanggan cocok dengan `jurnal_aged_receivable_2026-11-30.csv`.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { uraiBukuBesar, tahunPadaNomorInvoice } from './pengurai-buku-besar.js';
import { uraiNeraca } from './pembaca-neraca.js';
import { uraiUmurPiutang } from './pembaca-umur-piutang.js';
import { bacaCoa } from './pembaca-coa.js';
import { Uang } from './tipe.js';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DATA = path.join(AKAR, 'DOCS', 'data');

const bukuBesar = uraiBukuBesar(
  readFileSync(path.join(DATA, 'jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv'), 'utf8'),
);
const neraca = uraiNeraca(
  readFileSync(path.join(DATA, 'jurnal_balance_sheet_2026-11-30.csv'), 'utf8'),
);
const umurPiutang = uraiUmurPiutang(
  readFileSync(path.join(DATA, 'jurnal_aged_receivable_2026-11-30.csv'), 'utf8'),
);

/** Toleransi pembulatan antarberkas ekspor Jurnal. */
const TOLERANSI = new Uang('5');

function selisih(a: Uang, b: Uang): Uang {
  return a.minus(b).abs();
}

describe('Buku besar — keseimbangan (SRS-T04)', () => {
  it('membaca seluruh baris transaksi', () => {
    expect(bukuBesar.jumlahBaris).toBeGreaterThan(10_000);
    expect(bukuBesar.tahun).toBe(2026);
  });

  it('total debit sama dengan total kredit', () => {
    expect(bukuBesar.totalDebit.equals(bukuBesar.totalKredit)).toBe(true);
  });

  // Backlog dan SRS-T04 menyebut Rp 100.628.743.657,6 — angka yang sama, dipangkas
  // pada satu desimal. Penjumlahan Decimal atas 10.537 baris memberi nilai utuhnya.
  it('nilainya Rp 100.628.743.657,65 seperti pada berkas nyata', () => {
    expect(bukuBesar.totalDebit.toFixed(2)).toBe('100628743657.65');
    expect(
      bukuBesar.totalDebit.minus(new Uang('100628743657.6')).abs().lessThanOrEqualTo('0.05'),
    ).toBe(true);
  });
});

describe('Saldo kas dan piutang vs neraca 30/11/2026 (SRS-T04)', () => {
  // Akun kas yang bersaldo nol tidak muncul di neraca, karena itu daftar diambil
  // dari irisan kedua berkas.
  const kodeKas = [...bukuBesar.saldoAkhir.keys()].filter(
    (k) => k.startsWith('1-11') && neraca.saldo.has(k),
  );

  it('neraca memuat rekening kas dan bank yang ada di buku besar', () => {
    expect(kodeKas.length).toBeGreaterThanOrEqual(7);
  });

  it.each(kodeKas)('saldo akun kas %s cocok dengan neraca', (kode) => {
    const dariBukuBesar = bukuBesar.saldoAkhir.get(kode)!;
    const dariNeraca = neraca.saldo.get(kode)!;
    expect(selisih(dariBukuBesar, dariNeraca).lessThanOrEqualTo(TOLERANSI)).toBe(true);
  });

  it('seluruh akun yang ada di kedua berkas bersaldo sama', () => {
    const berbeda: string[] = [];
    let diperiksa = 0;

    for (const [kode, dariNeraca] of neraca.saldo) {
      const dariBukuBesar = bukuBesar.saldoAkhir.get(kode);
      if (!dariBukuBesar) continue; // baris kelompok pada neraca tidak ada di buku besar
      diperiksa++;
      if (!selisih(dariBukuBesar, dariNeraca).lessThanOrEqualTo(TOLERANSI)) {
        berbeda.push(`${kode}: buku besar ${dariBukuBesar} vs neraca ${dariNeraca}`);
      }
    }

    expect(diperiksa).toBeGreaterThanOrEqual(30);
    expect(berbeda).toEqual([]);
  });

  it('saldo piutang usaha 1-12100 cocok dengan neraca', () => {
    const dariBukuBesar = bukuBesar.saldoAkhir.get('1-12100')!;
    const dariNeraca = neraca.saldo.get('1-12100')!;
    expect(selisih(dariBukuBesar, dariNeraca).lessThanOrEqualTo(TOLERANSI)).toBe(true);
  });
});

describe('Umur piutang per pelanggan (SRS-T04)', () => {
  it('memuat enam pelanggan', () => {
    expect(umurPiutang.baris).toHaveLength(6);
  });

  it('totalnya cocok dengan saldo piutang usaha pada buku besar', () => {
    const dariBukuBesar = bukuBesar.saldoAkhir.get('1-12100')!;
    expect(selisih(umurPiutang.total, dariBukuBesar).lessThanOrEqualTo(TOLERANSI)).toBe(true);
  });

  it('totalnya cocok dengan neraca', () => {
    expect(
      selisih(umurPiutang.total, neraca.saldo.get('1-12100')!).lessThanOrEqualTo(TOLERANSI),
    ).toBe(true);
  });

  it('jumlah ember umur sama dengan total tiap pelanggan', () => {
    for (const p of umurPiutang.baris) {
      const jumlah = p.umur1Sd30.plus(p.umur31Sd60).plus(p.umur61Sd90).plus(p.umurLebih90);
      expect(selisih(jumlah, p.total).lessThanOrEqualTo(TOLERANSI), p.pelanggan).toBe(true);
    }
  });
});

describe('Turunan untuk data pengembangan', () => {
  it('menghasilkan realisasi bulanan untuk akun laba rugi', () => {
    expect(bukuBesar.realisasiBulanan.length).toBeGreaterThan(100);
    expect(bukuBesar.realisasiBulanan.every((r) => r.bulan >= 1 && r.bulan <= 12)).toBe(true);
    expect(bukuBesar.realisasiBulanan.some((r) => r.kodeAkun.startsWith('4-'))).toBe(true);
  });

  it('menghasilkan invoice penjualan dari sisi debit piutang usaha', () => {
    expect(bukuBesar.invoice.length).toBeGreaterThan(100);
    expect(bukuBesar.invoice.every((i) => i.jumlah.greaterThan(0))).toBe(true);
    expect(bukuBesar.invoice.every((i) => !i.nomor.startsWith('NO.'))).toBe(true);
  });

  it('menghasilkan penerimaan yang membawa nomor invoice (RUL-27, K-35)', () => {
    expect(bukuBesar.penerimaan.length).toBeGreaterThan(100);
    const bertahun = bukuBesar.penerimaan.filter(
      (p) => tahunPadaNomorInvoice(p.nomorInvoice) !== null,
    );
    // Tahun pada nomor invoice adalah dasar pemisahan omzet. Pada berkas nyata ±90%
    // penerimaan membawa nomor bertahun; sisanya memakai tahun terbit dari salinan
    // invoice bila ada (RUL-27).
    expect(bertahun.length / bukuBesar.penerimaan.length).toBeGreaterThan(0.85);
  });

  it('menghitung saldo kas awal tahun untuk ENT-04 opening_cash', () => {
    expect(bukuBesar.kasAwalTahun.greaterThan(0)).toBe(true);
  });

  it('menghasilkan saldo akhir bulan per rekening kas/bank', () => {
    expect(bukuBesar.saldoBankBulanan.length).toBeGreaterThan(10);
  });
});

describe('Daftar akun (COA) 197 akun', () => {
  it('membaca seluruh akun beserta kelompoknya', async () => {
    const { akun, kelompok } = await bacaCoa(
      path.join(DATA, 'jurnal_chart_of_accounts_2026-12-12.xlsx'),
    );
    expect(akun).toHaveLength(197);
    expect(kelompok.length).toBeGreaterThan(10);
    expect(akun.some((a) => a.kode === '4-10000')).toBe(true);
    expect(akun.find((a) => a.kode === '4-10000')?.jenis).toBe('revenue');
  });

  it('baris tanpa indentasi yang tidak punya anak adalah akun rinci, bukan kelompok', async () => {
    const { akun } = await bacaCoa(path.join(DATA, 'jurnal_chart_of_accounts_2026-12-12.xlsx'));
    const cari = (kode: string) => akun.find((a) => a.kode === kode)!;
    expect(cari('5-00000').kelompok).toBe(true);
    expect(cari('5-30000').kelompok).toBe(true); // induk 5-31000 dst. menurut pola kode
    expect(cari('5-40000')).toMatchObject({ kelompok: false, kodeKelompok: '5-40000' });
    expect(cari('5-11000')).toMatchObject({ kelompok: false, kodeKelompok: '5-00000' });
  });

  it('menolak lembar yang bukan ekspor Daftar Akun', async () => {
    const ExcelJS = (await import('exceljs')).default;
    const buku = new ExcelJS.Workbook();
    buku.addWorksheet('x').addRow(['Kode Akun', 'Nama']);
    const isi = Buffer.from(await buku.xlsx.writeBuffer());
    await expect(bacaCoa(isi)).rejects.toThrow(/bukan ekspor Daftar Akun/);
  });
});
