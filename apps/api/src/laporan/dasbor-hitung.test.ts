import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  hitungBiayaLaba as hitungBiayaLabaPpn,
  hitungKategori,
  hitungPendapatan,
  jumlahAtas,
} from './dasbor-hitung.js';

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
    pajak: dua({}),
    kasIni: dua({ 1: 30, 2: 40 }),
    kasLalu: dua({ 1: 50, 2: 10 }),
    piutangAwal: d(200),
    target: d(1200) as Prisma.Decimal | null,
  };
  it('rencana periode penuh, realisasi hanya bulan tersedia; serapan year-to-date ÷ target tahunan (US-88 B)', () => {
    const h = hitungPendapatan(dasar);
    expect(h.anggaranPeriode).toBe('600.00');
    expect(h.pendapatan).toBe('140.00');
    expect(h.target).toBe('1200.00');
    expect(h.penjualanTanpaPpnYtd).toBe('140.00');
    expect(h.rasioPendapatan).toBeCloseTo(140 / 1200);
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
    // Serapan memakai year-to-date (Jan–Feb), bukan hanya bulan periode.
    expect(h.penjualanTanpaPpnYtd).toBe('140.00');
    expect(h.rasioPendapatan).toBeCloseTo(140 / 1200);
  });
  it('target kosong atau nol → serapan "—" (null), bukan 0%', () => {
    expect(hitungPendapatan({ ...dasar, target: null }).rasioPendapatan).toBeNull();
    expect(hitungPendapatan({ ...dasar, target: d(0) }).rasioPendapatan).toBeNull();
    expect(hitungPendapatan({ ...dasar, target: null }).target).toBeNull();
  });
  it('periode tanpa realisasi → "—" (null), bukan 0', () => {
    const h = hitungPendapatan({
      ...dasar,
      bulan: [4, 5, 6],
      terealisasi: [],
      terealisasiSampaiAkhir: [],
    });
    expect(h.pendapatan).toBeNull();
    expect(h.omzet).toBeNull();
    expect(h.piutangAkhir).toBeNull();
    expect(h.rasioPendapatan).toBeNull();
    expect(h.anggaranPeriode).toBe('300.00');
  });
});

describe('PPN pada serapan (K-53, K-54)', () => {
  const dasarPpn = {
    bulan: [1],
    terealisasi: [1],
    terealisasiSampaiAkhir: [1],
    anggaran: dua({ 1: 100_000_000 }),
    invoice: dua({ 1: 111_000_000 }),
    pajak: dua({ 1: 11_000_000 }),
    kasIni: dua({}),
    kasLalu: dua({}),
    piutangAwal: d(0),
    target: d(100_000_000) as Prisma.Decimal | null,
  };
  it('invoice Rp 111 juta termasuk PPN Rp 11 juta terhadap target Rp 100 juta → serapan 100%, bukan 111%', () => {
    const h = hitungPendapatan(dasarPpn);
    expect(h.pendapatan).toBe('111000000.00');
    expect(h.pajak).toBe('11000000.00');
    expect(h.pendapatanTanpaPpn).toBe('100000000.00');
    expect(h.rasioPendapatan).toBeCloseTo(1);
  });
  it('laba kotor memakai penjualan tanpa PPN', () => {
    const b = hitungBiayaLabaPpn({
      bulan: [1],
      terealisasi: [1],
      pendapatanAnggaran: dua({ 1: 100_000_000 }),
      invoice: dua({ 1: 111_000_000 }),
      pajak: dua({ 1: 11_000_000 }),
      hpp: { anggaran: [], realisasi: [] },
      opex: { anggaran: [], realisasi: [] },
    });
    expect(b.labaKotor.realisasi).toBe('100000000.00');
  });
});

describe('hitungKategori', () => {
  it('tanpa realisasi pada periode → invoice dan kas "—" (null)', () => {
    const k = hitungKategori('committed', [1, 2, 3], [], dua({}), dua({ 1: 5 }), dua({}));
    expect(k.anggaran).toBe('0.00');
    expect(k.invoice).toBeNull();
    expect(k.kas).toBeNull();
  });
  it('rencana periode penuh; invoice dan kas hanya bulan terealisasi; tanpa serapan per kategori (US-88 B)', () => {
    const k = hitungKategori(
      'contracted',
      [1, 2, 3],
      [1],
      dua({ 1: 50, 2: 50, 3: 100 }),
      dua({ 1: 40 }),
      dua({ 1: 20 }),
    );
    expect(k).toEqual({
      kategori: 'contracted',
      anggaran: '200.00',
      invoice: '40.00',
      kas: '20.00',
    });
  });
});

describe('jumlahAtas', () => {
  it('menjumlah bulan terpilih', () => {
    expect(jumlahAtas(dua({ 1: 1, 3: 4 }), [1, 3]).toString()).toBe('5');
  });
});

import { hitungBiayaLaba, type AkunBiaya } from './dasbor-hitung.js';

describe('hitungBiayaLaba (RUL-24, FR-48, FR-49)', () => {
  const kel = (code: string, name: string, isi: Record<number, number>): AkunBiaya => ({
    kelompok: { code, name },
    bulan: dua(isi),
  });
  const dasar = {
    bulan: [1, 2, 3],
    terealisasi: [1, 2],
    pendapatanAnggaran: dua({ 1: 100, 2: 100, 3: 100 }),
    invoice: dua({ 1: 80, 2: 60 }),
    pajak: dua({}),
    hpp: {
      anggaran: [
        kel('5-10000', 'Purchasing', { 1: 30, 2: 30, 3: 30 }),
        kel('5-30000', 'Gaji', { 1: 10, 2: 10, 3: 10 }),
      ],
      realisasi: [
        kel('5-10000', 'Purchasing', { 1: 25, 2: 20 }),
        kel('5-30000', 'Gaji', { 1: 10, 2: 10 }),
      ],
    },
    opex: {
      anggaran: [kel('6-10000', 'Marketing', { 1: 20, 2: 20, 3: 20 })],
      realisasi: [kel('6-10000', 'Marketing', { 1: 5, 2: 5 })],
    },
  };
  it('laba kotor dan laba operasional realisasi memakai pendapatan basis invoice', () => {
    const h = hitungBiayaLaba(dasar);
    expect(h.hpp.realisasi).toBe('65.00');
    expect(h.opex.realisasi).toBe('10.00');
    expect(h.labaKotor.realisasi).toBe('75.00'); // 140 − 65
    expect(h.labaOperasional.realisasi).toBe('65.00'); // 75 − 10
    expect(h.labaKotor.anggaran).toBe('180.00'); // 300 − 120
    expect(h.labaOperasional.anggaran).toBe('120.00');
  });
  it('serapan terhadap anggaran periode penuh, per kelompok', () => {
    const h = hitungBiayaLaba(dasar);
    expect(h.hpp.anggaranPeriode).toBe('120.00');
    expect(h.hpp.rasio).toBeCloseTo(65 / 120);
    const p = h.hpp.kelompok.find((k) => k.kode === '5-10000')!;
    expect(p.anggaran).toBe('90.00');
    expect(p.realisasi).toBe('45.00');
    expect(p.rasio).toBeCloseTo(0.5);
  });
  it('rasio HPP dan operasional terhadap pendapatan', () => {
    const h = hitungBiayaLaba(dasar);
    expect(h.rasioHppTerhadapPendapatan).toBeCloseTo(65 / 140);
    expect(h.rasioOpexTerhadapPendapatan).toBeCloseTo(10 / 140);
  });
  it('tanpa realisasi: realisasi dan rasio null, anggaran tetap ada; laba bisa negatif', () => {
    const h = hitungBiayaLaba({ ...dasar, terealisasi: [] });
    expect(h.hpp.realisasi).toBeNull();
    expect(h.hpp.kelompok[0]!.realisasi).toBeNull();
    expect(h.labaKotor.realisasi).toBeNull();
    expect(h.labaOperasional.anggaran).toBe('120.00');
    const rugi = hitungBiayaLaba({ ...dasar, pendapatanAnggaran: dua({ 1: 10 }) });
    expect(rugi.labaKotor.anggaran).toBe('-110.00');
  });
});

import { hitungKasCapex } from './dasbor-hitung.js';

describe('hitungKasCapex (FR-50)', () => {
  const dasar = {
    bulan: [1, 2, 3, 4],
    terealisasi: [1, 2],
    proyeksi: dua({ 1: 900, 2: 850, 3: 800, 4: 780 }),
    saldoBank: [d(920), d(840), null, null, ...Array(8).fill(null)] as (Prisma.Decimal | null)[],
    capexAnggaran: dua({ 1: 100, 3: 100 }),
    capexRealisasi: dua({ 1: 90, 2: 10 }),
  };
  it('saldo acuan = bulan terakhir ber-saldo bank; selisih = realisasi − proyeksi', () => {
    const h = hitungKasCapex(dasar);
    expect(h.saldo).toEqual({
      bulan: 2,
      proyeksi: '850.00',
      realisasi: '840.00',
      selisih: '-10.00',
    });
    expect(h.realisasiBulan).toEqual(['920.00', '840.00', null, null]);
    expect(h.proyeksiBulan).toHaveLength(4);
  });
  it('tanpa saldo bank: acuan akhir periode, hanya proyeksi', () => {
    const h = hitungKasCapex({
      ...dasar,
      terealisasi: [],
      saldoBank: Array(12).fill(null),
    });
    expect(h.saldo).toEqual({ bulan: 4, proyeksi: '780.00', realisasi: null, selisih: null });
    expect(h.capex.realisasi).toBeNull();
  });
  it('CAPEX: realisasi terhadap anggaran periode penuh', () => {
    const h = hitungKasCapex(dasar);
    expect(h.capex.anggaran).toBe('200.00');
    expect(h.capex.realisasi).toBe('100.00');
    expect(h.capex.rasio).toBeCloseTo(0.5);
  });
});
