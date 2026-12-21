import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  asetMekari,
  bukuBesarNov2026,
  invoiceNov2026,
  pembayaranNov2026,
  tagihanMekari,
} from '../../../test/support/fixture-mekari.js';
import {
  barisDariBukuBesar,
  formatTanggalMekari,
  labaRugiDariBaris,
  pengeluaranKasDariBaris,
  petakanAset,
  petakanHutang,
  petakanInvoice,
  petakanPenerimaan,
  petakanPiutang,
  saldoBankDariBaris,
  transaksiBertagDariBaris,
  uraiTag,
} from './pemeta-mekari.js';

const tgl = (h: number, b: number, t = 2026) => new Date(Date.UTC(t, b - 1, h, 12));
const NOV_DARI = tgl(1, 11);
const NOV_SAMPAI = tgl(30, 11);
const s = (x: { toString(): string }) => x.toString();

describe('pemetaan buku besar (US-77)', () => {
  const baris = barisDariBukuBesar(bukuBesarNov2026);

  it('mengurai kode akun, tanggal tengah hari UTC, dan membulatkan derau pecahan ke sen', () => {
    expect(baris).toHaveLength(8);
    expect(baris[0]).toMatchObject({ kodeAkun: '1-11200', namaAkun: 'Bank Contoh A' });
    expect(baris[0]!.tanggal.toISOString()).toBe('2026-11-02T12:00:00.000Z');
    expect(baris[1]!.nomor).toBe('11160'); // spasi di depan dibuang
    expect(s(baris[3]!.kredit)).toBe('7082228.8');
  });

  it('laba rugi: tanda alami tiap jenis akun, hanya akun 4/5/6/8/9', () => {
    const lr = labaRugiDariBaris(baris);
    const per = Object.fromEntries(lr.map((x) => [`${x.kodeAkun}|${x.bulan}`, s(x.jumlah)]));
    expect(per).toEqual({ '4-10000|11': '90000000', '6-56000|11': '1701234.5' });
  });

  it('saldo bank: saldo baris terakhir tiap rekening kas/bank per bulan', () => {
    const sb = saldoBankDariBaris(baris);
    expect(sb.map((x) => [x.kodeAkun, x.bulan, s(x.saldo)])).toEqual([
      ['1-11200', 11, '186217771.2'],
      ['1-11400', 11, '30000000'],
    ]);
    expect(sb[0]!.tanggal.toISOString()).toBe('2026-11-30T12:00:00.000Z');
  });

  it('pengeluaran kas: pemindahan antarrekening dikeluarkan (RUL-32)', () => {
    const k = pengeluaranKasDariBaris(baris);
    expect(k.map((x) => [x.nomor, s(x.jumlah)])).toEqual([
      ['11160', '1700000'],
      ['11207', '7082228.8'],
    ]);
  });
});

describe('pemetaan invoice dan penerimaan (US-77)', () => {
  const akun = new Map<number, string | null>([
    [501, '4-10000'],
    [502, '4-20000'],
  ]);

  it('satu entri per baris invoice, jumlah total bersama pajak, sisa pembulatan ke baris terakhir', () => {
    const inv = petakanInvoice(invoiceNov2026, akun, NOV_DARI, NOV_SAMPAI);
    // draft dan invoice Oktober tidak ikut
    expect(inv.map((x) => x.nomor)).toEqual([
      'INV.001/XI/2026',
      'INV.002/XI/2026',
      'INV.002/XI/2026',
      'INV.003/XI/2026',
    ]);
    const dua = inv.filter((x) => x.nomor === 'INV.002/XI/2026');
    expect(dua.map((x) => s(x.jumlah))).toEqual(['111111111.11', '222222222.22']);
    expect(s(dua[0]!.jumlah.plus(dua[1]!.jumlah))).toBe('333333333.33');
    expect(dua.map((x) => s(x.terbayar))).toEqual(['77777777.78', '155555555.55']);
    expect(dua.map((x) => x.kodeAkun)).toEqual(['4-10000', '4-20000']);
    expect(dua[0]).toMatchObject({
      pelanggan: 'PT Pelanggan B',
      produkId: '501',
      produkNama: 'Produk 501',
    });
    expect(inv[3]).toMatchObject({ kodeAkun: null, produkId: null });
    expect(s(inv[0]!.terbayar)).toBe('111000000');
  });

  it('PPN (tax_amount) dibawa per baris tanpa mengubah total; tanpa PPN → 0 (K-53)', () => {
    const inv = petakanInvoice(invoiceNov2026, akun, NOV_DARI, NOV_SAMPAI);
    expect(s(inv[0]!.pajak)).toBe('11000000');
    expect(s(inv[0]!.jumlah)).toBe('111000000');
    expect(inv.filter((x) => x.nomor === 'INV.002/XI/2026').every((x) => x.pajak.isZero())).toBe(
      true,
    );
  });

  it('penerimaan: satu baris per alokasi invoice, nomor dinormalkan, draft diabaikan', () => {
    const p = petakanPenerimaan(pembayaranNov2026, NOV_DARI, NOV_SAMPAI);
    expect(p.map((x) => [x.nomorInvoice, s(x.jumlah), x.rekening])).toEqual([
      ['INV.001/XI/2026', '111000000', 'Bank Contoh A'],
      ['INV.002/XI/2026', '233333333.33', 'Bank Contoh A'],
    ]);
    expect(p[0]!.tanggalBayar.toISOString()).toBe('2026-11-20T12:00:00.000Z');
  });
});

describe('pemetaan aset, piutang, hutang (US-77)', () => {
  it('aset disaring menurut tanggal perolehan', () => {
    const a = petakanAset(asetMekari, NOV_DARI, NOV_SAMPAI);
    expect(a.map((x) => [x.nama, s(x.jumlah), x.kodeAkun])).toEqual([
      ['Laptop Contoh', '16835759', null],
    ]);
  });

  it('piutang: hanya invoice sah dengan sisa > 0', () => {
    const p = petakanPiutang(invoiceNov2026);
    expect(p.map((x) => [x.nomorInvoice, s(x.sisa)])).toEqual([
      ['INV.002/XI/2026', '100000000'],
      ['INV.003/XI/2026', '5000000'],
      ['INV.005/X/2026', '1000'],
    ]);
    expect(p[0]).toMatchObject({ pelanggan: 'PT Pelanggan B' });
    expect(p[0]!.jatuhTempo!.toISOString()).toBe('2026-12-30T12:00:00.000Z');
  });

  it('hutang: hanya tagihan dengan sisa > 0', () => {
    const h = petakanHutang(tagihanMekari);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ nomorTagihan: 'PI.001/2026', pemasok: 'PT Pemasok A' });
    expect(s(h[0]!.sisa)).toBe('12000000');
  });
});

describe('formatTanggalMekari', () => {
  it('dd/mm/yyyy', () => {
    expect(formatTanggalMekari(tgl(1, 3))).toBe('01/03/2026');
  });
});

describe('US-98 tag transaksi', () => {
  it('uraiTag memecah dan merapikan tag', () => {
    expect(uraiTag(' #A_B_C_2027 , #Anton;#X ')).toEqual(['#A_B_C_2027', '#Anton', '#X']);
    expect(uraiTag('')).toEqual([]);
    expect(uraiTag(null)).toEqual([]);
  });

  it('hanya baris bertag pada akun penjualan/HPP/beban; 5-4* dan akun neraca diabaikan', () => {
    const dasar = barisDariBukuBesar(bukuBesarNov2026)[0]!;
    const baris = (kodeAkun: string, debit: number, kredit: number, tags: string) => ({
      ...dasar,
      kodeAkun,
      debit: new Prisma.Decimal(debit),
      kredit: new Prisma.Decimal(kredit),
      tags,
    });
    const hasil = transaksiBertagDariBaris([
      baris('4-10000', 0, 1000, '#P1'),
      baris('4-10000', 100, 0, '#P1'),
      baris('5-10000', 300, 0, '#P1, #P2'),
      baris('6-56000', 50, 0, ''),
      baris('5-40100', 10, 0, '#P1'),
      baris('1-11200', 0, 10, '#P1'),
    ]);
    expect(hasil.map((h) => [h.jenis, h.kodeAkun, s(h.jumlah), h.tags.length])).toEqual([
      ['penjualan', '4-10000', '1000', 1],
      ['penjualan', '4-10000', '-100', 1],
      ['biaya', '5-10000', '300', 2],
    ]);
  });
});
