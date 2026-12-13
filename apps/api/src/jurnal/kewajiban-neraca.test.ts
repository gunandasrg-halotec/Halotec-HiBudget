/** US-39 — pembaca umur hutang dan pemilihan saldo kewajiban neraca untuk `ap_open` (ENT-33). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { uraiNeraca, type BarisNeraca } from './pembaca-neraca.js';
import { uraiUmurHutang } from './pembaca-umur-hutang.js';
import { akunInduk, pilihKewajibanNeraca } from './kewajiban-neraca.js';
import { bacaCoa } from './pembaca-coa.js';
import { Uang } from './tipe.js';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DATA = path.join(AKAR, 'DOCS', 'data');
const baca = (nama: string) => readFileSync(path.join(DATA, nama), 'utf8');

const n = (kodeAkun: string, saldo: number | string, namaAkun = kodeAkun): BarisNeraca => ({
  kodeAkun,
  namaAkun,
  saldo: new Uang(saldo),
});

describe('uraiUmurHutang', () => {
  it('berkas nyata 30/11/2026 hanya berisi baris kepala → kosong', () => {
    const h = uraiUmurHutang(baca('jurnal_aged_payable_2026-11-30.csv'));
    expect(h.baris).toEqual([]);
    expect(h.total.toFixed(2)).toBe('0.00');
  });

  it('kolom pemasok pertama dipakai apa pun judulnya; baris Total di kaki diabaikan', () => {
    const isi = [
      'Translation missing: id.reports.aged-receivable.vendor-label,Total,1 - 30 Hari,31 - 60 Hari,61 - 90 Hari,> 90 Hari',
      'PT Pemasok A,1500000.5,1000000.5,500000,0,0',
      ' CV Pemasok B ,250000,,,,250000',
      'Total,1750000.5,1000000.5,500000,0,250000',
      ',,,,,',
    ].join('\n');
    const h = uraiUmurHutang(isi);
    expect(h.baris.map((b) => b.pemasok)).toEqual(['PT Pemasok A', 'CV Pemasok B']);
    expect(h.baris[0]!.total.toFixed(2)).toBe('1500000.50');
    expect(h.baris[0]!.umur31Sd60.toFixed(0)).toBe('500000');
    expect(h.baris[1]!.umurLebih90.toFixed(0)).toBe('250000');
    expect(h.baris[1]!.umur1Sd30.toFixed(0)).toBe('0');
    expect(h.total.toFixed(2)).toBe('1750000.50');
  });

  it('berkas kosong sama sekali → kosong', () => {
    expect(uraiUmurHutang('').baris).toEqual([]);
  });
});

describe('pilihKewajibanNeraca', () => {
  it('hanya akun daun kewajiban jangka pendek bersaldo > 0; kelompok dan 2-2xxxx tidak', () => {
    const neraca = [
      n('2-14000', 46),
      n('2-14100', 20),
      n('2-14200', 26),
      n('2-15000', 80),
      n('2-16000', 9),
      n('2-17000', 31),
      n('2-18000', 70),
      n('2-18100', 0),
      n('2-18200', 70),
      n('2-18300', -5),
      n('2-20000', 13),
      n('2-23000', 13),
    ];
    expect(pilihKewajibanNeraca(neraca, { umurHutangKosong: true }).map((b) => b.kodeAkun)).toEqual(
      ['2-14100', '2-14200', '2-15000', '2-17000', '2-18200'],
    );
  });

  it('hutang usaha 2-11xxx hanya bila umur hutang kosong; PPN 2-12xxx dan gaji 2-13xxx selalu', () => {
    const neraca = [n('2-11000', 500), n('2-12100', 40), n('2-13000', 60)];
    expect(pilihKewajibanNeraca(neraca, { umurHutangKosong: true }).map((b) => b.kodeAkun)).toEqual(
      ['2-11000', '2-12100', '2-13000'],
    );
    expect(
      pilihKewajibanNeraca(neraca, { umurHutangKosong: false }).map((b) => b.kodeAkun),
    ).toEqual(['2-12100', '2-13000']);
  });

  it('COA menentukan induk: 2-11001 bukan anak 2-11000; kelompok tanpa anak tetap daun', () => {
    const coa = [
      { kode: '2-11000', kodeKelompok: '2-11000' },
      { kode: '2-11001', kodeKelompok: '2-11001' },
      { kode: '2-15000', kodeKelompok: '2-15000' },
      { kode: '2-18000', kodeKelompok: '2-18000' },
      { kode: '2-18500', kodeKelompok: '2-18000' },
    ];
    const neraca = [n('2-11000', 1), n('2-11001', 2), n('2-15000', 3), n('2-18000', 4)];
    // 2-18000 induk menurut COA walau anaknya bersaldo nol (tidak muncul di neraca).
    expect([...akunInduk(neraca, coa)]).toEqual(['2-18000']);
    expect(akunInduk(neraca)).toEqual(new Set(['2-11000']));
    expect(
      pilihKewajibanNeraca(neraca, { coa, umurHutangKosong: true }).map((b) => b.kodeAkun),
    ).toEqual(['2-11000', '2-11001', '2-15000']);
  });

  it('neraca nyata 30/11/2026 + COA: tujuh akun daun, jumlah sama dengan kelompoknya', async () => {
    const neraca = uraiNeraca(baca('jurnal_balance_sheet_2026-11-30.csv'));
    const { akun } = await bacaCoa(path.join(DATA, 'jurnal_chart_of_accounts_2026-12-12.xlsx'));
    const dipilih = pilihKewajibanNeraca(neraca.baris, { coa: akun, umurHutangKosong: true });
    expect(dipilih.map((b) => b.kodeAkun)).toEqual([
      '2-14100',
      '2-14200',
      '2-15000',
      '2-17000',
      '2-18100',
      '2-18200',
      '2-18500',
    ]);
    const jumlah = dipilih.reduce((s, b) => s.plus(b.saldo), new Uang(0));
    const kelompok = ['2-14000', '2-15000', '2-17000', '2-18000'].reduce(
      (s, k) => s.plus(neraca.saldo.get(k)!),
      new Uang(0),
    );
    expect(jumlah.toFixed(2)).toBe(kelompok.toFixed(2));
    expect(jumlah.toFixed(2)).toBe('2372813901.87');
  });
});
