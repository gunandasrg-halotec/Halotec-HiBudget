import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { laporanPdf } from './ekspor-pdf.js';
import { laporanXlsx } from './ekspor-xlsx.js';
import { teksSel } from './lembar.js';
import { lembarAvr, lembarKasMingguan, lembarPendapatan } from './susun.js';
import type { HasilAvr } from '../avr/avr.service.js';
import type { LaporanPendapatan } from '../pendapatan/pendapatan.service.js';
import type { LaporanKasMingguan } from '../kas-mingguan.service.js';

const b = (kode: string, anggaran: string, realisasi: string | null, serapan: number | null) => ({
  kode,
  nama: `Akun ${kode}`,
  anggaran,
  realisasi,
  varians: realisasi === null ? null : (Number(anggaran) - Number(realisasi)).toFixed(2),
  serapan,
  warna: null,
  peringatan: false,
});

const avr = {
  tahun: 2027,
  dari: 1,
  sampai: 3,
  dokumen: { id: 'x', version: 1, status: 'berlaku' },
  bulanTerealisasi: [1, 2],
  status: 'sebagian',
  sebab: 'Realisasi baru tersedia Januari–Februari.',
  serapanPenjualan: {
    target: '1000000000.00',
    realisasiYtd: '250000000.00',
    rasio: 0.25,
    warna: 'merah',
    peringatan: true,
  },
  pendapatan: {
    akun: [b('4-10000', '300000000.00', '250000000.00', null)],
    total: b('', '300000000.00', '250000000.00', null),
  },
  hpp: {
    kelompok: [
      {
        ...b('5-10000', '100000000.00', null, null),
        akun: [b('5-10100', '100000000.00', null, null)],
      },
    ],
    total: b('', '100000000.00', null, null),
  },
  opex: { kelompok: [], total: b('', '0.00', '0.00', null) },
  labaOperasional: b('', '200000000.00', null, null),
} as unknown as HasilAvr;

async function bacaXlsx(buf: Buffer) {
  const buku = new ExcelJS.Workbook();
  await buku.xlsx.load(buf as unknown as ArrayBuffer);
  return buku.worksheets[0]!;
}

describe('ekspor laporan (US-60)', () => {
  it('XLSX Anggaran vs Realisasi memuat angka numerik yang sama dengan laporan', async () => {
    const s = await bacaXlsx(await laporanXlsx(lembarAvr(avr)));
    const baris = new Map<string, ExcelJS.Row>();
    s.eachRow((r) => baris.set(String(r.getCell(1).value), r));
    const pend = baris.get('  4-10000 Akun 4-10000')!;
    expect(pend.getCell(2).value).toBe(300000000);
    expect(pend.getCell(3).value).toBe(250000000);
    expect(pend.getCell(4).value).toBe(50000000);
    expect(pend.getCell(5).value).toBe('—'); // penjualan tanpa serapan per baris (US-88 B)
    expect(pend.getCell(2).numFmt).toContain('#,##0');
    const serapan = [...baris.entries()].find(([k]) =>
      k.startsWith('Serapan penjualan tahunan'),
    )![1];
    expect(serapan.getCell(2).value).toBe(1000000000);
    expect(serapan.getCell(3).value).toBe(250000000);
    expect(serapan.getCell(5).value).toBeCloseTo(0.25);
    expect(serapan.getCell(5).numFmt).toBe('0.0%');
    // gerbang/tidak tersedia → "—" dan sebabnya tercatat
    expect(baris.get('    5-10100 Akun 5-10100')!.getCell(3).value).toBe('—');
    const teks: string[] = [];
    s.eachRow((r) => teks.push(String(r.getCell(1).value)));
    expect(teks.some((t) => t.includes('Realisasi baru tersedia'))).toBe(true);
  });

  it('teks sel mengikuti layar (Rupiah utuh)', () => {
    expect(teksSel({ rp: 416666667 })).toBe('416.666.667');
    expect(teksSel({ pct: 0.724 })).toBe('72,4%');
    expect(teksSel(null)).toBe('—');
  });

  it('PDF dihasilkan untuk ketiga laporan', async () => {
    const dasar = { tersedia: { invoice: [], kas: [] }, catatan: [] };
    const seri = { bulan: Array(12).fill('1000000.00'), total: '12000000.00' };
    const pend = {
      ...dasar,
      tahun: 2027,
      dari: 1,
      sampai: 2,
      kategori: [
        {
          kode: 'contracted',
          anggaran: seri,
          invoice: seri,
          pajak: seri,
          tanpaPpn: seri,
          kas: seri,
          piutang: seri,
        },
      ],
      total: {
        anggaran: seri,
        invoice: seri,
        pajak: seri,
        tanpaPpn: seri,
        bulanPpnBelumTerisi: [2],
        kas: seri,
        piutang: seri,
      },
      target: '1000000000.00',
      serapan: { penjualanTanpaPpnYtd: '5.00', rasio: 0.5, warna: 'merah', peringatan: false },
      pencapaian: {
        target: '1000000000.00',
        tingkat: [
          {
            kode: 'a',
            label: 'A',
            utama: false,
            potensi: false,
            jumlah: '1.00',
            persen: 0.1,
            sisa: '2.00',
          },
          {
            kode: 'b',
            label: 'B',
            utama: true,
            potensi: false,
            jumlah: '2.00',
            persen: 0.2,
            sisa: '1.00',
          },
          {
            kode: 'c',
            label: 'C',
            utama: false,
            potensi: true,
            jumlah: '3.00',
            persen: null,
            sisa: null,
          },
        ],
      },
      invoiceTerhadapProyek: [
        {
          kategori: 'contracted',
          nilaiProyek: '10.00',
          invoiceTanpaPpn: '5.00',
          rasio: 0.5,
          belumTertaut: 1,
        },
      ],
      omzet: { tahunLalu: seri, tahunIni: seri, total: seri, pendapatanDiakui: seri },
      proyek: {
        kosongSebab: null,
        baris: [
          {
            id: '1',
            kode: 'P1',
            nama: 'Proyek',
            kategori: 'contracted',
            invoice: '5.00',
            kas: null,
            nilaiProyek: '10.00',
            invoiceTanpaPpn: '5.00',
            tertaut: true,
            rasioInvoice: 0.5,
            hppRencana: '4.00',
            marginRencana: { margin: '6.00', persen: 0.6, hppBelumDiisi: false },
            realisasi: {
              adaTransaksi: true,
              invoiceTanpaPpn: '5.00',
              hppRealisasi: '2.00',
              biaya: '3.00',
              margin: '2.00',
              persen: 0.4,
            },
          },
        ],
        margin: [
          {
            kategori: 'contracted',
            nilaiProyek: '10.00',
            hppRencana: '4.00',
            marginRencana: { margin: '6.00', persen: 0.6, hppBelumDiisi: false },
            realisasi: {
              adaTransaksi: false,
              invoiceTanpaPpn: '0.00',
              hppRealisasi: '0.00',
              biaya: '0.00',
              margin: null,
              persen: null,
            },
          },
        ],
      },
    } as unknown as LaporanPendapatan;
    const sel = { proyeksi: '100.00', realisasi: null, selisih: null, warna: null };
    const kas = {
      year: 2027,
      month: 1,
      statusDokumen: 'disetujui',
      gerbang: { terbuka: false, sebab: 'Belum disetujui.' },
      catatan: [],
      baris: [
        {
          jenis: 'baris',
          arah: 'penerimaan',
          label: 'Tagihan',
          sumber: 'anggaran',
          diLuarAnggaran: false,
          minggu: [sel, sel, sel, sel],
          bulan: sel,
        },
      ],
    } as unknown as LaporanKasMingguan;
    for (const l of [lembarAvr(avr), lembarPendapatan(pend), lembarKasMingguan(kas)]) {
      const pdf = await laporanPdf(l);
      expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    }
    const s = await bacaXlsx(await laporanXlsx(lembarPendapatan(pend)));
    expect(s.rowCount).toBeGreaterThan(10);
    // US-99: kolom margin dan keterangan proyek tanpa transaksi bertag ada di ekspor.
    const teks: string[] = [];
    s.eachRow((r) => r.eachCell((c) => teks.push(String(c.value))));
    expect(teks).toContain('Margin realisasi');
    expect(teks).toContain('belum ada transaksi bertag');
    const sk = await bacaXlsx(await laporanXlsx(lembarKasMingguan(kas)));
    let ditemukan = false;
    sk.eachRow((r) => {
      if (r.getCell(1).value === 'Tagihan') {
        ditemukan = true;
        expect(r.getCell(3).value).toBe(100);
        expect(r.getCell(4).value).toBe('—');
      }
    });
    expect(ditemukan).toBe(true);
  });
});
