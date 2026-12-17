import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { uraiBarisBukuBesar, agregasiBukuBesar } from './pengurai-buku-besar.js';
import { hitungPengeluaranKas } from './pengeluaran-kas.js';
import { mingguDariTanggal } from '../anggaran-kas/bangkit.js';
import { Uang, type BarisBukuBesar } from './tipe.js';

const D = (n: number) => new Uang(n);
const baris = (
  tgl: string,
  kode: string,
  nomor: string,
  debit: number,
  kredit: number,
  transaksi = 'Bank Withdrawal',
): BarisBukuBesar => ({
  kodeAkun: kode,
  namaAkun: kode,
  tanggal: new Date(`${tgl}T00:00:00Z`),
  transaksi,
  nomor,
  keterangan: '',
  debit: D(debit),
  kredit: D(kredit),
  saldo: D(0),
  tags: '',
  produk: '',
});

describe('RUL-32 pengeluaran kas dari buku besar', () => {
  it('menghitung kredit akun kas/bank dan mengabaikan akun lain serta saldo awal', () => {
    const r = hitungPengeluaranKas([
      baris('2027-01-02', '1-11200', 'A1', 0, 1000),
      baris('2027-01-02', '6-56000', 'A1', 1000, 0),
      baris('2026-12-31', '1-11200', '', 0, 0, 'Saldo Awal'),
      baris('2027-01-03', '1-12100', 'B', 0, 500), // bukan kas/bank
    ]);
    expect(r.pengeluaran).toHaveLength(1);
    expect(r.pengeluaran[0]!.jumlah.toString()).toBe('1000');
    expect(r.pemindahan.toString()).toBe('0');
  });

  it('mengeluarkan pemindahan antarrekening (debit dan kredit, tanggal dan nomor sama)', () => {
    const r = hitungPengeluaranKas([
      baris('2027-01-05', '1-11200', 'TRF.1', 0, 5_000_000, 'Bank Transfer'),
      baris('2027-01-05', '1-11120', 'TRF.1', 5_000_000, 0, 'Bank Transfer'),
      // nomor sama tetapi tanggal lain: bukan pasangan
      baris('2027-01-06', '1-11120', 'TRF.1', 0, 700),
    ]);
    expect(r.pemindahan.toString()).toBe('5000000');
    expect(r.pengeluaran).toHaveLength(1);
    expect(r.pengeluaran[0]!.jumlah.toString()).toBe('700');
  });

  it('biaya admin pada nomor yang sama tetap menjadi pengeluaran', () => {
    const r = hitungPengeluaranKas([
      baris('2027-02-02', '1-11200', 'TRF.2', 0, 10_002_500, 'Bank Transfer'),
      baris('2027-02-02', '1-11120', 'TRF.2', 10_000_000, 0, 'Bank Transfer'),
    ]);
    expect(r.pengeluaran).toHaveLength(1);
    expect(r.pengeluaran[0]!.jumlah.toString()).toBe('2500');
    expect(r.pemindahan.toString()).toBe('10000000');
  });

  it('pengelompokan ke minggu 1–4 mengikuti RUL-13', () => {
    const r = hitungPengeluaranKas([
      baris('2027-03-07', '1-11200', 'N1', 0, 100),
      baris('2027-03-08', '1-11200', 'N2', 0, 200),
      baris('2027-03-31', '1-11200', 'N3', 0, 400),
    ]);
    const minggu = [0, 0, 0, 0];
    for (const p of r.pengeluaran)
      minggu[mingguDariTanggal(p.tanggal.getUTCDate()) - 1]! += +p.jumlah;
    expect(minggu).toEqual([100, 200, 0, 400]);
  });
});

describe('PPN keluaran dari buku besar (K-53)', () => {
  const inv = (kode: string, k: number, d = 0) =>
    baris('2026-11-20', kode, 'INV.001/XI/2026', d, k, 'Sales Invoice');
  it('PPN = kredit akun 2-12100 pada Sales Invoice bernomor sama', () => {
    const a = agregasiBukuBesar([inv('4-10000', 100), inv('2-12100', 11), inv('1-12100', 0, 111)]);
    expect(a.adaAkunPpnKeluaran).toBe(true);
    expect(a.invoice[0]!.pajak!.toFixed(0)).toBe('11');
  });
  it('tanpa akun 2-12100 pajak tidak diketahui (null)', () => {
    const a = agregasiBukuBesar([inv('4-10000', 100), inv('1-12100', 0, 100)]);
    expect(a.adaAkunPpnKeluaran).toBe(false);
    expect(a.invoice[0]!.pajak).toBeNull();
  });
});

describe('RUL-32 terhadap buku besar nyata (DOCS/data)', () => {
  const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
  const isi = readFileSync(
    path.join(AKAR, 'DOCS/data/jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv'),
    'utf8',
  );
  const bb = uraiBarisBukuBesar(isi);
  const agg = agregasiBukuBesar(bb);
  const r = hitungPengeluaranKas(bb);

  it('saldo kas dan bank akhir = saldo awal + penerimaan − pengeluaran (pemindahan keluar dari kedua sisi)', () => {
    let akhir = new Uang(0);
    for (const [kode, v] of agg.saldoAkhir) if (kode.startsWith('1-11')) akhir = akhir.plus(v);
    const jumlah = r.pengeluaran.reduce((s, p) => s.plus(p.jumlah), new Uang(0));
    expect(agg.kasAwalTahun.plus(r.penerimaanLain).minus(jumlah).toFixed(2)).toBe(akhir.toFixed(2));
  });

  it('memuat pemindahan antarrekening yang dikeluarkan dan tidak ada pengeluaran ≤ 0', () => {
    expect(r.pemindahan.greaterThan(0)).toBe(true);
    expect(r.pengeluaran.length).toBeGreaterThan(100);
    expect(r.pengeluaran.every((p) => p.jumlah.greaterThan(0))).toBe(true);
  });
});
