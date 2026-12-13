/** US-39 — fungsi murni penarikan hutang & kewajiban terbuka ke D1 (FR-14f, API-21, ENT-33). */
import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  jadwalAwalHutang,
  kunciDariBaris,
  kunciHutang,
  labelHutang,
  rencanakanTarikHutang,
  saringGanda,
  urutkanHutang,
  type Hutang,
} from './hutang.js';

const d = (v: number) => new Prisma.Decimal(v);
const teks = (a: Prisma.Decimal[]) => a.map((v) => v.toFixed(0));

const tagihan = (
  id: string,
  no: string | null,
  pem: string,
  jt: string | null,
  sisa = 100,
): Hutang => ({
  id,
  sourceKind: 'aging',
  billNumber: no,
  supplier: pem,
  accountId: null,
  akun: null,
  dueDate: jt ? new Date(`${jt}T00:00:00Z`) : null,
  outstanding: d(sisa),
});
const akun = (id: string, code: string, name: string, sisa = 100): Hutang => ({
  id,
  sourceKind: 'neraca',
  billNumber: null,
  supplier: null,
  accountId: `akun-${code}`,
  akun: { code, name },
  dueDate: null,
  outstanding: d(sisa),
});

describe('label dan kunci hutang', () => {
  it('per tagihan, per pemasok, dan akun neraca', () => {
    expect(labelHutang(tagihan('1', 'BILL/01', 'PT A', null))).toBe('BILL/01 · PT A');
    expect(labelHutang(tagihan('2', null, ' PT B ', null))).toBe('PT B');
    expect(labelHutang(akun('3', '2-15000', 'BPJS Payable'))).toBe('2-15000 BPJS Payable');
    expect(kunciHutang(tagihan('1', 'BILL/01', 'PT A', null))).toBe('tagihan:BILL/01');
    expect(kunciHutang(tagihan('2', '  ', 'PT B', null))).toBe('pemasok:PT B');
    expect(kunciHutang(akun('3', '2-15000', 'BPJS Payable'))).toBe('akun:2-15000');
  });

  it('kunci baris lama: kode akun bila ada, selain itu dari label', () => {
    expect(kunciDariBaris({ label: '2-15000 BPJS Payable', kodeAkun: '2-15000' })).toBe(
      'akun:2-15000',
    );
    expect(kunciDariBaris({ label: 'BILL/01 · PT A', kodeAkun: null })).toBe('tagihan:BILL/01');
    expect(kunciDariBaris({ label: 'PT B', kodeAkun: null })).toBe('pemasok:PT B');
  });
});

describe('jadwalAwalHutang', () => {
  it('umur hutang: bulan jatuh tempo bila di tahun anggaran, selain itu Januari', () => {
    expect(teks(jadwalAwalHutang(tagihan('1', 'B', 'A', '2027-04-20', 60), 2027))).toEqual([
      '0',
      '0',
      '0',
      '60',
      ...Array(8).fill('0'),
    ]);
    expect(teks(jadwalAwalHutang(tagihan('1', 'B', 'A', '2026-12-20', 60), 2027))[0]).toBe('60');
  });

  it('neraca: selalu Januari', () => {
    const h = { ...akun('1', '2-14100', 'PPh 21', 20), dueDate: new Date('2027-05-01') };
    expect(teks(jadwalAwalHutang(h, 2027))).toEqual(['20', ...Array(11).fill('0')]);
  });
});

describe('rencanakanTarikHutang', () => {
  it('mencocokkan dengan kode akun / nomor tagihan / pemasok walau id ap_open berganti', () => {
    const lama = [
      { id: 'l1', label: '2-15000 BPJS Payable', kodeAkun: '2-15000', hutang: null },
      { id: 'l2', label: 'BILL/01 · PT A', kodeAkun: null, hutang: null },
      { id: 'l3', label: '2-17000 Accrued Expenses', kodeAkun: '2-17000', hutang: null },
    ];
    const baru = [
      akun('b1', '2-15000', 'BPJS (ganti nama)'),
      tagihan('b2', 'BILL/01', 'PT A', null),
      tagihan('b3', null, 'PT Baru', null),
    ];
    const r = rencanakanTarikHutang(lama, baru);
    expect(r.perbarui).toEqual([
      { lineId: 'l1', hutang: baru[0] },
      { lineId: 'l2', hutang: baru[1] },
    ]);
    expect(r.tambah).toEqual([baru[2]]);
    expect(r.hapus).toEqual(['l3']);
  });
});

describe('urutkanHutang dan saringGanda', () => {
  it('umur hutang dahulu menurut jatuh tempo, lalu neraca menurut kode akun', () => {
    const u = urutkanHutang([
      akun('n2', '2-18200', 'X'),
      tagihan('a2', null, 'PT Z', null),
      akun('n1', '2-14100', 'Y'),
      tagihan('a1', 'B/2', 'PT A', '2027-02-01'),
    ]);
    expect(u.map((h) => h.id)).toEqual(['a1', 'a2', 'n1', 'n2']);
  });

  it('hutang usaha 2-11xxx dari neraca dibuang bila umur hutang ada', () => {
    const neraca = [akun('n1', '2-11000', 'Accounts Payable'), akun('n2', '2-15000', 'BPJS')];
    expect(saringGanda(neraca).map((h) => h.id)).toEqual(['n1', 'n2']);
    expect(saringGanda([...neraca, tagihan('a', null, 'PT A', null)]).map((h) => h.id)).toEqual([
      'n2',
      'a',
    ]);
  });
});
