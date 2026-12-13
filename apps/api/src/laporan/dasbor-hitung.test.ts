import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { hitungKategori, hitungPendapatan, jumlahAtas } from './dasbor-hitung.js';

const d = (n: number) => new Prisma.Decimal(n);
const dua = (isi: Record<number, number>) =>
  Array.from({ length: 12 }, (_, i) => d(isi[i + 1] ?? 0));

describe('hitungPendapatan (FR-47, RUL-21, RUL-26, RUL-27)', () => {
  const dasar = {
    bulan: [1, 2, 3, 4, 5, 6],
    terealisasi: [1, 2],
    terealisasiSampaiAkhir: [1, 2],
    anggaran: dua({ 1: 100, 2: 100, 3: 100, 4: 100, 5: 100, 6: 100 }),
    invoice: dua({ 1: 80, 2: 60 }),
    kasIni: dua({ 1: 30, 2: 40 }),
    kasLalu: dua({ 1: 50, 2: 10 }),
    piutangAwal: d(200),
  };
  it('anggaran periode penuh, realisasi hanya bulan tersedia', () => {
    const h = hitungPendapatan(dasar);
    expect(h.anggaranPeriode).toBe('600.00');
    expect(h.pendapatan).toBe('140.00');
    expect(h.rasioPendapatan).toBeCloseTo(140 / 600);
    expect(h.invoice).toEqual(['80.00', '60.00', null, null, null, null]);
  });
  it('omzet = dua komponen, tidak dijumlah dengan pendapatan', () => {
    const h = hitungPendapatan(dasar);
    expect(h.omzetTahunIni).toBe('70.00');
    expect(h.omzetTahunLalu).toBe('60.00');
    expect(h.omzet).toBe('130.00');
    expect(h.rasioTertagih).toBeCloseTo(70 / 140);
  });
  it('piutang = awal + invoice − seluruh kas (RUL-21)', () => {
    expect(hitungPendapatan(dasar).piutangAkhir).toBe('210.00');
  });
  it('piutang periode lanjutan memuat bulan sebelum periode', () => {
    const h = hitungPendapatan({
      ...dasar,
      bulan: [2],
      terealisasi: [2],
      terealisasiSampaiAkhir: [1, 2],
    });
    expect(h.pendapatan).toBe('60.00');
    expect(h.piutangAkhir).toBe('210.00');
  });
  it('periode tanpa realisasi → "—" (null), bukan 0', () => {
    const h = hitungPendapatan({ ...dasar, bulan: [4, 5, 6], terealisasi: [] });
    expect(h.pendapatan).toBeNull();
    expect(h.omzet).toBeNull();
    expect(h.piutangAkhir).toBeNull();
    expect(h.rasioPendapatan).toBeNull();
    expect(h.anggaranPeriode).toBe('300.00');
  });
});

describe('hitungKategori', () => {
  it('kategori tanpa anggaran pada periode → tanpa persentase', () => {
    const k = hitungKategori('committed', [1, 2, 3], [1, 2], dua({}), dua({ 1: 5 }), dua({}));
    expect(k.anggaran).toBe('0.00');
    expect(k.invoice).toBeNull();
    expect(k.rasioInvoice).toBeNull();
  });
  it('invoice dan kas terhadap anggaran periode penuh', () => {
    const k = hitungKategori(
      'contracted',
      [1, 2, 3],
      [1],
      dua({ 1: 50, 2: 50, 3: 100 }),
      dua({ 1: 40 }),
      dua({ 1: 20 }),
    );
    expect(k.rasioInvoice).toBeCloseTo(0.2);
    expect(k.rasioKas).toBeCloseTo(0.1);
  });
});

describe('jumlahAtas', () => {
  it('menjumlah bulan terpilih', () => {
    expect(jumlahAtas(dua({ 1: 1, 3: 4 }), [1, 3]).toString()).toBe('5');
  });
});
