import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  bulanTagihAwal,
  jadwalAwal,
  keteranganRencanaInvoice,
  labelRencanaInvoice,
  rekonsiliasi,
  sebutanKategori,
} from './rencana-invoice.js';

const d = (v: number | string) => new Prisma.Decimal(v);

describe('jadwal awal rencana invoice (US-37, FR-18)', () => {
  it('awalan nxt_ menggeser ke bulan berikutnya, ini_ tetap di bulan terbit', () => {
    expect(bulanTagihAwal(3, 'nxt_w3')).toBe(4);
    expect(bulanTagihAwal(3, 'nxt_rata')).toBe(4);
    expect(bulanTagihAwal(3, 'ini_w1')).toBe(3);
    expect(bulanTagihAwal(12, 'ini_rata')).toBe(12);
  });

  it('jatuh setelah Desember atau nonkas → tidak terjadwal tahun itu', () => {
    expect(bulanTagihAwal(12, 'nxt_w2')).toBeNull();
    expect(bulanTagihAwal(5, 'nonkas')).toBeNull();
    expect(jadwalAwal(12, d(100), 'nxt_w4').every((v) => v.isZero())).toBe(true);
  });

  it('seluruh nilai pada satu bulan', () => {
    const j = jadwalAwal(2, d('250000000'), 'nxt_w3');
    expect(j.map((v) => v.toFixed(0))).toEqual(['0', '0', '250000000', ...Array(9).fill('0')]);
  });
});

describe('rekonsiliasi kategori (RUL-12)', () => {
  it('selisih = rencana − anggaran, Rupiah utuh', () => {
    const r = rekonsiliasi(d('1000000000'), d('850500000'));
    expect(r.selisih.toFixed(2)).toBe('-149500000.00');
    expect(r.keterangan).toBe(
      'Nilai proyek kategori 1.000.000.000 · nilai invoice direncanakan 850.500.000 · selisih -149.500.000',
    );
  });

  it('selisih nol diberi tanda ✓', () => {
    const r = rekonsiliasi(d('500000000'), d('500000000'));
    expect(r.selisih.isZero()).toBe(true);
    expect(r.keterangan).toBe(
      'Nilai proyek kategori 500.000.000 · nilai invoice direncanakan 500.000.000 ✓',
    );
  });

  it('label, keterangan baris, dan sebutan kategori', () => {
    expect(labelRencanaInvoice('INV-01', 'Autogate')).toBe('INV-01 · Autogate');
    expect(labelRencanaInvoice('INV-01', null)).toBe('INV-01');
    expect(keteranganRencanaInvoice(d('120000000'), 3, 2027)).toBe(
      'Rencana invoice · nilai 120.000.000 · terbit Mar 2027',
    );
    expect(sebutanKategori('contracted')).toBe('Berkontrak');
  });
});
