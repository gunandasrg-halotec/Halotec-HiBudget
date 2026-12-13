import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { pecahOmzet, tahunDariNomorInvoice } from './omzet.js';

const d = (n: number) => new Prisma.Decimal(n);
const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

describe('tahunDariNomorInvoice', () => {
  it('mengambil tahun pada nomor', () => {
    expect(tahunDariNomorInvoice('HI.067/GA/INV/VIII/2025')).toBe(2025);
    expect(tahunDariNomorInvoice('HI.001/INV/I/2027')).toBe(2027);
  });
  it('tanpa tahun → null; angka lain bukan tahun', () => {
    expect(tahunDariNomorInvoice('INV-12345')).toBeNull();
    expect(tahunDariNomorInvoice('INV-1234567')).toBeNull();
  });
});

describe('pecahOmzet (RUL-27)', () => {
  it('memisahkan pembayaran invoice tahun lalu dan tahun ini menurut bulan bayar', () => {
    const r = pecahOmzet(
      2027,
      [
        { paidDate: tgl('2027-01-10'), invoiceNumber: 'HI.001/INV/XI/2026', amount: d(100) },
        { paidDate: tgl('2027-01-20'), invoiceNumber: 'HI.002/INV/I/2027', amount: d(40) },
        { paidDate: tgl('2027-02-03'), invoiceNumber: 'HI.003/INV/XII/2026', amount: d(7) },
        { paidDate: tgl('2026-12-31'), invoiceNumber: 'HI.004/INV/XII/2026', amount: d(999) },
      ],
      new Map(),
    );
    expect(r.tahunLalu[0]!.toString()).toBe('100');
    expect(r.tahunIni[0]!.toString()).toBe('40');
    expect(r.tahunLalu[1]!.toString()).toBe('7');
    expect(r.tahunLalu.reduce((s, v) => s.add(v), d(0)).toString()).toBe('107');
  });
  it('tanggal terbit di salinan mengalahkan tahun pada nomor', () => {
    const r = pecahOmzet(
      2027,
      [{ paidDate: tgl('2027-03-01'), invoiceNumber: 'X/2027', amount: d(5) }],
      new Map([['X/2027', 2026]]),
    );
    expect(r.tahunLalu[2]!.toString()).toBe('5');
  });
  it('tahun tak dikenal dihitung ke tahun ini dan dicatat terpisah', () => {
    const r = pecahOmzet(
      2027,
      [{ paidDate: tgl('2027-03-01'), invoiceNumber: 'ABC', amount: d(5) }],
      new Map(),
    );
    expect(r.tahunIni[2]!.toString()).toBe('5');
    expect(r.takDikenal[2]!.toString()).toBe('5');
  });
});
