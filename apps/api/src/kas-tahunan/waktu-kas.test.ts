import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import { WAKTU_KAS } from '@hibudget/shared';
import {
  geserKas,
  hitungBiayaKas,
  hutangAkhirTahun,
  type AturanHitung,
  type MasukanBiayaKas,
} from './waktu-kas.js';

const d = (v: number | string) => new Prisma.Decimal(v);
const deret = (...v: number[]) => [...v, ...Array(12 - v.length).fill(0)].map(d);
const naik = () => Array.from({ length: 12 }, (_, i) => d((i + 1) * 10));
const teks = (a: readonly Prisma.Decimal[]) => a.map((v) => v.toFixed(0));

const aturan = (
  id: string,
  timing: AturanHitung['timing'],
  akunIds: string[] = [],
  isCapex = false,
): AturanHitung => ({ id, label: `Aturan ${id}`, timing, isCapex, akunIds });

describe('geserKas (RUL-05)', () => {
  it('ini_*: bulan sumber = bulan yang sama, semua varian minggu/rata sama', () => {
    for (const t of WAKTU_KAS.filter((w) => w.startsWith('ini_'))) {
      expect(teks(geserKas(naik(), t))).toEqual(teks(naik()));
    }
  });

  it('nxt_*: bulan sumber = bulan sebelumnya; Januari dari Desember tahun lalu bila ada', () => {
    for (const t of WAKTU_KAS.filter((w) => w.startsWith('nxt_'))) {
      const dengan = teks(geserKas(naik(), t, d(999)));
      expect(dengan).toEqual([
        '999',
        '10',
        '20',
        '30',
        '40',
        '50',
        '60',
        '70',
        '80',
        '90',
        '100',
        '110',
      ]);
      // Tanpa akrual Desember tahun lalu: Januari nol (kewajiban lalu dari ap_open/D1, BR-19).
      expect(teks(geserKas(naik(), t))[0]).toBe('0');
      expect(teks(geserKas(naik(), t, null))[0]).toBe('0');
    }
  });

  it('nonkas tidak pernah menjadi kas', () => {
    expect(teks(geserKas(naik(), 'nonkas', d(5)))).toEqual(Array(12).fill('0'));
  });
});

describe('hitungBiayaKas (RUL-05, RUL-06, RUL-09)', () => {
  const dasar: MasukanBiayaKas = {
    aturan: [
      aturan('gaji', 'ini_w4', ['a-gaji', 'a-gaji2']),
      aturan('pph', 'nxt_w2', ['a-pph']),
      aturan('susut', 'nonkas', ['a-susut']),
      aturan('kosong', 'ini_rata', []),
      aturan('capex', 'ini_w2', [], true),
    ],
    akrual: new Map([
      ['a-gaji', deret(100, 100, 100)],
      ['a-gaji2', deret(0, 50)],
      ['a-pph', naik()],
      ['a-susut', deret(70, 70)],
      ['a-lepas', deret(0, 0, 5)],
      ['a-nol', deret()],
    ]),
    capex: deret(0, 0, 300),
  };

  it('satu baris per aturan kas, tanpa nonkas dan tanpa CAPEX; urutan masukan dipertahankan', () => {
    const h = hitungBiayaKas(dasar);
    expect(h.d2.map((x) => x.aturan.id)).toEqual(['gaji', 'pph', 'kosong']);
    expect(teks(h.d2[0]!.bulan).slice(0, 3)).toEqual(['100', '150', '100']);
    expect(teks(h.d2[2]!.bulan)).toEqual(Array(12).fill('0'));
    // Akrual akun nonkas tidak masuk baris mana pun.
    const total = h.d2.reduce((s, x) => s + x.bulan.reduce((t, v) => t + v.toNumber(), 0), 0);
    expect(total).toBe(350 + (10 + 20 + 30 + 40 + 50 + 60 + 70 + 80 + 90 + 100 + 110));
  });

  it('nxt_* Januari tanpa tahun lalu = 0; Desember tahun berjalan tidak masuk tahun ini', () => {
    const pph = hitungBiayaKas(dasar).d2[1]!;
    expect(teks(pph.bulan)[0]).toBe('0');
    expect(teks(pph.bulan)[11]).toBe('110');
    expect(pph.bulan.some((v) => v.equals(120))).toBe(false);
  });

  it('nxt_* Januari memakai akrual Desember tahun lalu bila tersedia', () => {
    const h = hitungBiayaKas({
      ...dasar,
      akrualLalu: new Map([
        ['a-pph', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 45)],
        ['a-gaji', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 999)],
      ]),
    });
    expect(teks(h.d2[1]!.bulan)[0]).toBe('45');
    // Aturan ini_* tidak terpengaruh tahun lalu.
    expect(teks(h.d2[0]!.bulan)[0]).toBe('100');
  });

  it('RUL-06: akun beranggaran tanpa aturan tidak dihitung dan dilaporkan; akun bernilai nol diabaikan', () => {
    const h = hitungBiayaKas(dasar);
    expect(h.tanpaAturan).toEqual(['a-lepas']);
    expect(h.ganda).toEqual([]);
  });

  it('akun pada dua aturan dihitung sekali pada aturan pertama menurut urutan', () => {
    const h = hitungBiayaKas({
      ...dasar,
      aturan: [aturan('x', 'ini_w1', ['a-gaji']), ...dasar.aturan],
    });
    expect(teks(h.d2[0]!.bulan).slice(0, 2)).toEqual(['100', '100']);
    expect(teks(h.d2.find((x) => x.aturan.id === 'gaji')!.bulan).slice(0, 2)).toEqual(['0', '50']);
    expect(h.ganda).toEqual(['a-gaji']);
    // Aturan nonkas yang lebih dulu juga "memiliki" akunnya.
    const n = hitungBiayaKas({
      ...dasar,
      aturan: [aturan('n', 'nonkas', ['a-gaji']), ...dasar.aturan],
    });
    expect(teks(n.d2.find((x) => x.aturan.id === 'gaji')!.bulan)[0]).toBe('0');
  });

  it('D3: CAPEX menurut aturan is_capex', () => {
    expect(teks(hitungBiayaKas(dasar).d3).slice(0, 4)).toEqual(['0', '0', '300', '0']);
    const nxt = hitungBiayaKas({
      ...dasar,
      aturan: [...dasar.aturan.slice(0, 4), aturan('capex', 'nxt_w1', [], true)],
      capexLalu: deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 25),
    });
    expect(teks(nxt.d3).slice(0, 4)).toEqual(['25', '0', '0', '300']);
    // Tanpa aturan CAPEX aktif: bulan yang sama.
    const tanpa = hitungBiayaKas({ ...dasar, aturan: dasar.aturan.slice(0, 4) });
    expect(teks(tanpa.d3).slice(0, 4)).toEqual(['0', '0', '300', '0']);
  });
});

describe('hutangAkhirTahun (memo US-41, BR-19)', () => {
  it('menjumlahkan akrual Desember aturan nxt_* (termasuk CAPEX nxt_*) per aturan dan total', () => {
    const h = hutangAkhirTahun({
      aturan: [
        aturan('gaji', 'ini_w4', ['a']),
        aturan('pph', 'nxt_w2', ['b', 'c']),
        aturan('lain', 'nxt_rata', ['a']),
        aturan('susut', 'nonkas', ['e']),
        aturan('capex', 'nxt_w3', [], true),
      ],
      akrual: new Map([
        ['a', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 500)],
        ['b', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30)],
        ['c', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12)],
        ['e', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 77)],
      ]),
      capex: deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 200),
    });
    expect(h.perAturan.map((x) => [x.aturan.id, x.nilai.toFixed(0)])).toEqual([
      ['pph', '42'],
      // Akun `a` milik aturan pertama (ini_w4), jadi tidak dihitung ganda di sini.
      ['lain', '0'],
      ['capex', '200'],
    ]);
    expect(h.total.toFixed(0)).toBe('242');
  });

  it('jumlah kas setahun + hutang akhir tahun = akrual setahun + Desember tahun lalu', () => {
    const m: MasukanBiayaKas = {
      aturan: [aturan('pph', 'nxt_w2', ['a'])],
      akrual: new Map([['a', naik()]]),
      akrualLalu: new Map([['a', deret(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7)]]),
    };
    const kas = hitungBiayaKas(m).d2[0]!.bulan.reduce((s, v) => s.add(v), d(0));
    expect(kas.add(hutangAkhirTahun(m).total).toFixed(0)).toBe(String(780 + 7));
  });
});
