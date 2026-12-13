import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  bagiKeMinggu,
  jumlahBaris,
  layakDibangkitkan,
  melebihiTurunan,
  mingguDariTanggal,
  type BarisBangkit,
} from './bangkit.js';

const d = (n: number | string) => new Prisma.Decimal(n);
const angka = (a: Prisma.Decimal[]) => a.map((x) => x.toNumber());

describe('RUL-04 pembagian nilai bulan ke minggu', () => {
  it('ini_w4 dan nxt_w2 menaruh seluruh nilai di satu minggu', () => {
    expect(angka(bagiKeMinggu(d(120), 'ini_w4'))).toEqual([0, 0, 0, 120]);
    expect(angka(bagiKeMinggu(d(50), 'nxt_w2'))).toEqual([0, 50, 0, 0]);
    expect(angka(bagiKeMinggu(d(7), 'ini_w1'))).toEqual([7, 0, 0, 0]);
  });

  it('rata dibagi empat dan sisa pembulatan masuk minggu 4 (total tetap)', () => {
    expect(angka(bagiKeMinggu(d(100), 'ini_rata'))).toEqual([25, 25, 25, 25]);
    const w = bagiKeMinggu(d('100.01'), 'nxt_rata');
    expect(w.map((x) => x.toFixed(2))).toEqual(['25.00', '25.00', '25.00', '25.01']);
    expect(w.reduce((s, x) => s.add(x), d(0)).toFixed(2)).toBe('100.01');
  });

  it('nonkas tidak pernah menjadi kas', () => {
    expect(angka(bagiKeMinggu(d(999), 'nonkas'))).toEqual([0, 0, 0, 0]);
  });
});

describe('RUL-13 minggu dari tanggal', () => {
  it('batas minggu 7, 14, 21', () => {
    expect([1, 7, 8, 14, 15, 21, 22, 31].map(mingguDariTanggal)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('RUL-18 / BR-13 penanda di luar anggaran', () => {
  it('hanya menandai bila melebihi nilai turunan; tanpa turunan tidak ditandai di sini', () => {
    expect(melebihiTurunan(d(11), d(10))).toBe(true);
    expect(melebihiTurunan(d(10), d(10))).toBe(false);
    expect(melebihiTurunan(d(9), d(10))).toBe(false);
    expect(melebihiTurunan(d(9), null)).toBe(false);
  });

  it('baris bernilai nol tidak dibangkitkan; jumlahBaris menjumlahkan total', () => {
    const b = (n: number): BarisBangkit => ({
      jenis: 'pengeluaran',
      sumber: 'anggaran',
      label: 'x',
      keterangan: '',
      cashRuleId: null,
      invoiceRef: null,
      total: d(n),
      minggu: [],
    });
    expect([b(0), b(3)].filter(layakDibangkitkan)).toHaveLength(1);
    expect(jumlahBaris([b(1), b(2)]).toNumber()).toBe(3);
  });
});
