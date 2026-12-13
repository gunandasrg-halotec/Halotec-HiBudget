import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { susunLaporanKas, warnaSelisih, type BarisProyeksi } from './kas-mingguan-hitung.js';

const d = (n: number) => new Prisma.Decimal(n);
const baris = (
  jenis: 'penerimaan' | 'pengeluaran',
  minggu: number[],
  sumber: BarisProyeksi['sumber'] = 'anggaran',
): BarisProyeksi => ({
  jenis,
  sumber,
  label: `${jenis} ${minggu.join(',')}`,
  keterangan: null,
  akun: null,
  diLuarAnggaran: sumber === 'manual',
  minggu: minggu.map(d),
});

const proy = {
  saldoAwalBulan: d(100),
  penerimaan: [baris('penerimaan', [10, 0, 20, 0])],
  pengeluaran: [baris('pengeluaran', [0, 5, 0, 15]), baris('pengeluaran', [0, 0, 0, 3], 'manual')],
};

describe('warnaSelisih (FR-56)', () => {
  it('penerimaan di bawah proyeksi merah, di atas hijau', () => {
    expect(warnaSelisih(d(-1), 'penerimaan')).toBe('merah');
    expect(warnaSelisih(d(1), 'penerimaan')).toBe('hijau');
  });
  it('pengeluaran di atas proyeksi merah, di bawah hijau', () => {
    expect(warnaSelisih(d(1), 'pengeluaran')).toBe('merah');
    expect(warnaSelisih(d(-1), 'pengeluaran')).toBe('hijau');
  });
  it('nol atau tanpa realisasi tidak berwarna', () => {
    expect(warnaSelisih(d(0), 'saldo')).toBeNull();
    expect(warnaSelisih(null, 'saldo')).toBeNull();
  });
});

describe('susunLaporanKas', () => {
  it('tanpa realisasi: proyeksi saja, "—" pada realisasi dan selisih', () => {
    const h = susunLaporanKas(proy, null);
    const awal = h.baris[0]!;
    expect(awal.minggu[0]!.proyeksi).toBe('100.00');
    expect(awal.minggu[0]!.realisasi).toBeNull();
    const akhir = h.baris.at(-1)!;
    expect(akhir.bulan!.proyeksi).toBe('107.00');
    expect(h.grafik.proyeksi).toEqual(['110.00', '105.00', '125.00', '107.00']);
    expect(h.grafik.realisasi).toEqual([null, null, null, null]);
    expect(h.pengeluaranDiLuarAnggaran).toBe('3.00');
  });

  it('dengan realisasi: penerimaan per minggu, pengeluaran bulan dari saldo bank', () => {
    const h = susunLaporanKas(proy, {
      penerimaanMinggu: [d(10), d(0), d(15), d(0)],
      saldoAwal: d(100),
      saldoAkhir: d(95),
    });
    const tr = h.baris.find((b) => b.jenis === 'total' && b.arah === 'penerimaan')!;
    expect(tr.minggu[2]).toMatchObject({ realisasi: '15.00', selisih: '-5.00', warna: 'merah' });
    expect(tr.bulan).toMatchObject({ proyeksi: '30.00', realisasi: '25.00', selisih: '-5.00' });
    const te = h.baris.find((b) => b.jenis === 'total' && b.arah === 'pengeluaran')!;
    // 100 + 25 − 95 = 30 terhadap proyeksi 23 → lebih besar → merah
    expect(te.bulan).toMatchObject({ realisasi: '30.00', selisih: '7.00', warna: 'merah' });
    expect(te.minggu[0]!.realisasi).toBeNull();
    const akhir = h.baris.at(-1)!;
    expect(akhir.minggu[3]).toMatchObject({
      realisasi: '95.00',
      selisih: '-12.00',
      warna: 'merah',
    });
    expect(h.grafik.realisasi[3]).toBe('95.00');
    const kt = h.baris.find((b) => b.jenis === 'kas_tersedia')!;
    expect(kt.minggu[0]!.realisasi).toBe('110.00');
  });

  it('tanpa saldo bank pengeluaran tidak diturunkan', () => {
    const h = susunLaporanKas(proy, {
      penerimaanMinggu: [d(1), d(0), d(0), d(0)],
      saldoAwal: null,
      saldoAkhir: null,
    });
    const te = h.baris.find((b) => b.jenis === 'total' && b.arah === 'pengeluaran')!;
    expect(te.bulan!.realisasi).toBeNull();
  });

  it('baris di luar anggaran ditandai', () => {
    const h = susunLaporanKas(proy, null);
    expect(h.baris.filter((b) => b.diLuarAnggaran)).toHaveLength(1);
  });
});
