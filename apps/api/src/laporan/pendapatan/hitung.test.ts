import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { blokKategori, bulanPpnBelumTerisi, jumlahDeret } from './hitung.js';

const d = (n: number) => new Prisma.Decimal(n);
const bulan = (...n: number[]) => Array.from({ length: 12 }, (_, i) => d(n[i] ?? 0));
const ada = (n: number) => Array.from({ length: 12 }, (_, i) => i < n);

describe('blokKategori (FR-55, RUL-21, RUL-22)', () => {
  const m = {
    anggaran: bulan(100, 100, 100),
    invoice: bulan(60, 50, 40),
    pajak: bulan(),
    kas: bulan(10, 30, 20),
  };
  it('total hanya bulan terealisasi; serapan terhadap anggaran periode penuh', () => {
    const b = blokKategori('contracted', m, { invoice: ada(2), kas: ada(2) }, 1, 3);
    expect(b.anggaran.total).toBe('300.00');
    expect(b.invoice.total).toBe('110.00');
    expect(b.kas.total).toBe('40.00');
    expect(b.rasioInvoice).toBeCloseTo(110 / 300);
    expect(b.invoice.bulan[2]).toBeNull();
  });
  it('piutang akhir = invoice − kas kumulatif sampai bulan terakhir tersedia', () => {
    const b = blokKategori('contracted', m, { invoice: ada(3), kas: ada(3) }, 1, 3);
    expect(b.piutang.bulan.slice(0, 3)).toEqual(['50.00', '70.00', '90.00']);
    expect(b.piutang.total).toBe('90.00');
  });
  it('realisasi belum tersedia → "—"; anggaran nol → rasio null', () => {
    const b = blokKategori(
      'leads',
      { anggaran: bulan(), invoice: bulan(), pajak: bulan(), kas: bulan() },
      { invoice: ada(0), kas: ada(0) },
      1,
      3,
    );
    expect(b.invoice.total).toBeNull();
    expect(b.piutang.total).toBeNull();
    expect(b.rasioInvoice).toBeNull();
  });
  it('kas tertutup tapi invoice terbuka: piutang tidak dihitung', () => {
    const b = blokKategori('contracted', m, { invoice: ada(3), kas: ada(0) }, 1, 3);
    expect(b.invoice.total).toBe('150.00');
    expect(b.kas.total).toBeNull();
    expect(b.piutang.total).toBeNull();
  });
});

describe('PPN (K-53, K-54)', () => {
  const m = {
    anggaran: bulan(100),
    invoice: bulan(111),
    pajak: bulan(11),
    kas: bulan(55.5),
  };
  it('serapan dari penjualan tanpa PPN, bukan dari total invoice', () => {
    const b = blokKategori('contracted', m, { invoice: ada(1), kas: ada(1) }, 1, 1);
    expect(b.invoice.total).toBe('111.00');
    expect(b.pajak.total).toBe('11.00');
    expect(b.tanpaPpn.total).toBe('100.00');
    expect(b.rasioInvoice).toBeCloseTo(1);
    expect(b.rasioKas).toBeCloseTo(0.5);
  });
  it('bulan dengan invoice tetapi tanpa nilai PPN ditandai', () => {
    expect(bulanPpnBelumTerisi(bulan(100, 50), bulan(0, 5))).toEqual([1]);
  });
});

describe('jumlahDeret', () => {
  it('menjumlah per bulan', () => {
    expect(jumlahDeret([bulan(1, 2), bulan(10, 20)])[1]!.toString()).toBe('22');
  });
});
