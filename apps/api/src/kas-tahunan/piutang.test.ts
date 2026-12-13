/** US-36 — fungsi murni penarikan piutang terbuka ke B1 (FR-14e, API-21). */
import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  jadwalAwal,
  kunciDariLabel,
  kunciPiutang,
  labelPiutang,
  rencanakanTarik,
  urutkanPiutang,
  type Piutang,
} from './piutang.js';

const d = (v: number | string) => new Prisma.Decimal(v);
const teks = (a: Prisma.Decimal[]) => a.map((v) => v.toFixed(0));

const inv = (id: string, no: string, pel: string, jt: string | null, sisa = 100): Piutang => ({
  id,
  granularity: 'invoice',
  invoiceNumber: no,
  customer: pel,
  dueDate: jt ? new Date(`${jt}T00:00:00Z`) : null,
  outstanding: d(sisa),
});
const pel = (id: string, nama: string, sisa = 100): Piutang => ({
  id,
  granularity: 'customer',
  invoiceNumber: null,
  customer: nama,
  dueDate: null,
  outstanding: d(sisa),
});

describe('label dan kunci piutang', () => {
  it('per invoice: "<nomor> · <pelanggan>"; per pelanggan: nama pelanggan', () => {
    expect(labelPiutang(inv('1', 'INV/001', 'PT A', null))).toBe('INV/001 · PT A');
    expect(labelPiutang(pel('2', ' PT B '))).toBe('PT B');
    expect(kunciPiutang(inv('1', 'INV/001', 'PT A', null))).toBe('invoice:INV/001');
    expect(kunciPiutang(pel('2', 'PT B'))).toBe('customer:PT B');
  });

  it('rincian invoice tanpa nomor diperlakukan per pelanggan', () => {
    const p = { ...inv('1', '', 'PT A', null), invoiceNumber: null };
    expect(labelPiutang(p)).toBe('PT A');
    expect(kunciPiutang(p)).toBe('customer:PT A');
  });

  it('kunci dari label sama dengan kunci piutangnya', () => {
    expect(kunciDariLabel('INV/001 · PT A')).toBe('invoice:INV/001');
    expect(kunciDariLabel('PT B')).toBe('customer:PT B');
  });
});

describe('jadwalAwal', () => {
  it('jatuh tempo di tahun anggaran → seluruh sisa pada bulan jatuh tempo', () => {
    expect(teks(jadwalAwal(inv('1', 'X', 'A', '2027-03-15', 250), 2027))).toEqual([
      '0',
      '0',
      '250',
      ...Array(9).fill('0'),
    ]);
  });

  it('sudah lewat, tahun berikutnya, atau tanpa tanggal → Januari', () => {
    for (const jt of ['2026-11-30', '2028-02-01', null]) {
      expect(teks(jadwalAwal(inv('1', 'X', 'A', jt, 80), 2027))).toEqual([
        '80',
        ...Array(11).fill('0'),
      ]);
    }
  });
});

describe('rencanakanTarik', () => {
  it('mencocokkan dengan kunci stabil walau id ar_open berganti; sisanya ditambah/dihapus', () => {
    const lama = [
      { id: 'l1', label: 'INV/001 · PT A', piutang: null },
      { id: 'l2', label: 'INV/002 · PT A', piutang: inv('lama-2', 'INV/002', 'PT A', null) },
      { id: 'l3', label: 'INV/003 · PT C', piutang: null },
    ];
    const baru = [
      inv('b1', 'INV/001', 'PT A (ganti nama)', null),
      inv('b2', 'INV/002', 'PT A', null),
      inv('b4', 'INV/004', 'PT D', null),
    ];
    const r = rencanakanTarik(lama, baru);
    expect(r.perbarui).toEqual([
      { lineId: 'l1', piutang: baru[0] },
      { lineId: 'l2', piutang: baru[1] },
    ]);
    expect(r.tambah).toEqual([baru[2]]);
    expect(r.hapus).toEqual(['l3']);
  });

  it('per pelanggan dicocokkan dengan nama; pergantian rincian = baris baru', () => {
    const lama = [{ id: 'l1', label: 'PT A', piutang: null }];
    const r = rencanakanTarik(lama, [pel('b1', 'PT A'), inv('b2', 'INV/9', 'PT A', null)]);
    expect(r.perbarui).toEqual([{ lineId: 'l1', piutang: expect.objectContaining({ id: 'b1' }) }]);
    expect(r.tambah.map((p) => p.id)).toEqual(['b2']);
    expect(r.hapus).toEqual([]);
  });
});

describe('urutkanPiutang', () => {
  it('jatuh tempo terdekat dahulu, tanpa tanggal di akhir, lalu label', () => {
    const u = urutkanPiutang([
      pel('c', 'PT Z'),
      inv('b', 'INV/2', 'A', '2027-02-01'),
      pel('a', 'PT B'),
      inv('d', 'INV/1', 'A', '2026-12-01'),
    ]);
    expect(u.map((p) => p.id)).toEqual(['d', 'b', 'a', 'c']);
  });
});
