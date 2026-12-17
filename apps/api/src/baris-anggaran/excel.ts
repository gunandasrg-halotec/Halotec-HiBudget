/**
 * US-67 — format berkas Excel anggaran tahunan (FR-13): satu lembar per tab isian
 * (Pendapatan, HPP, Beban Operasional, Lain-lain). Kolom: Kode Akun · Nama Akun · Kategori ·
 * Lokasi · Januari…Desember · Total. Nilai berupa rupiah penuh (bukan juta). Hanya sel bulan
 * yang dibaca saat impor; kolom lain bersifat keterangan.
 */
import ExcelJS from 'exceljs';
import { Prisma } from '@prisma/client';
import {
  BULAN_PANJANG,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  type BagianAkun,
  type KategoriPendapatan,
} from '@hibudget/shared';
import type { TabAnggaran } from './baris-anggaran.service.js';

export const LEMBAR_ANGGARAN: { bagian: BagianAkun; nama: string }[] = [
  { bagian: 'pendapatan', nama: 'Target Penjualan' },
  { bagian: 'hpp', nama: 'HPP' },
  { bagian: 'opex', nama: 'Beban Operasional' },
  { bagian: 'lain', nama: 'Lain-lain' },
];

/** Nama lembar lama pada berkas ekspor sebelum Sprint 13; tetap dibaca saat impor. */
const NAMA_LEMBAR_LAMA: Record<string, BagianAkun> = {
  pendapatan: 'pendapatan', // legacy-istilah-ok
};

export const KOLOM_KODE = 1;
export const KOLOM_KATEGORI = 3;
export const KOLOM_BULAN_PERTAMA = 5;
const BARIS_KEPALA = 4;
const MEREK = 'FFD52B39';
const FORMAT_RUPIAH = '#,##0.00;[Red]-#,##0.00';

/** Pendapatan terdiri atas kategori; akun lain memakai sel kosong. */
const NAMA_KATEGORI_BERKAS: Record<KategoriPendapatan, string> = NAMA_KATEGORI;

export async function anggaranXlsx(
  tahun: number,
  versi: number,
  status: string,
  tab: TabAnggaran[],
): Promise<Buffer> {
  const buku = new ExcelJS.Workbook();
  buku.creator = 'HiBudget';
  for (const { bagian, nama } of LEMBAR_ANGGARAN) {
    const data = tab.find((t) => t.tab === bagian);
    const s = buku.addWorksheet(nama, {
      views: [{ state: 'frozen', xSplit: 4, ySplit: BARIS_KEPALA }],
    });
    s.addRow([`Anggaran Tahunan ${tahun} — ${nama}`]).font = { bold: true, size: 14 };
    s.addRow([
      `Versi ${versi} (${status}). Nilai dalam rupiah penuh. Hanya sel Januari–Desember yang dibaca saat impor; jangan ubah kode akun atau kategori.`,
    ]).font = { color: { argb: 'FF666666' } };
    s.addRow([]);
    const kepala = s.addRow([
      'Kode Akun',
      'Nama Akun',
      'Kategori',
      'Lokasi',
      ...BULAN_PANJANG,
      'Total',
    ]);
    kepala.eachCell((c, i) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MEREK } };
      c.alignment = { horizontal: i >= KOLOM_BULAN_PERTAMA ? 'right' : 'left' };
    });
    for (const b of data?.baris ?? []) {
      const r = s.addRow([
        b.code,
        b.name,
        b.category ? NAMA_KATEGORI_BERKAS[b.category] : '',
        b.location === 'medan' ? 'Medan' : b.location === 'jakarta' ? 'Jakarta' : 'Umum',
        ...b.bulan.map((v) => Number(v)),
        null,
      ]);
      const total = KOLOM_BULAN_PERTAMA + 12;
      r.getCell(total).value = {
        formula: `SUM(${colHuruf(KOLOM_BULAN_PERTAMA)}${r.number}:${colHuruf(total - 1)}${r.number})`,
        result: Number(b.total),
      };
      for (let c = KOLOM_BULAN_PERTAMA; c <= total; c++) r.getCell(c).numFmt = FORMAT_RUPIAH;
    }
    s.getColumn(1).width = 12;
    s.getColumn(2).width = 38;
    s.getColumn(3).width = 26;
    s.getColumn(4).width = 10;
    for (let c = KOLOM_BULAN_PERTAMA; c <= KOLOM_BULAN_PERTAMA + 12; c++) s.getColumn(c).width = 16;
  }
  return Buffer.from(await buku.xlsx.writeBuffer());
}

function colHuruf(n: number): string {
  let s = '';
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26))
    s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}

export interface BarisExcel {
  lembar: string;
  bagian: BagianAkun;
  /** Nomor baris pada lembar (mulai 1). */
  baris: number;
  kode: string;
  kategoriMentah: string;
  /** 12 nilai bulan; `null` = sel kosong (tidak diubah); `'galat'` ditandai lewat `galatSel`. */
  bulan: (Prisma.Decimal | null)[];
  galatSel: string[];
}

export interface HasilBaca {
  baris: BarisExcel[];
  lembarTakDikenal: string[];
  lembarTanpaKepala: string[];
}

function teksSel(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if ('result' in v && v.result !== undefined) return teksSel(v.result as ExcelJS.CellValue);
    if ('richText' in v) return v.richText.map((x) => x.text).join('');
    if ('text' in v) return String(v.text);
    if (v instanceof Date) return v.toISOString();
    return '';
  }
  return String(v).trim();
}

function nilaiSel(v: ExcelJS.CellValue): { nilai: Prisma.Decimal | null; galat?: string } {
  const mentah =
    v !== null && typeof v === 'object' && 'result' in v ? (v.result as ExcelJS.CellValue) : v;
  if (mentah === null || mentah === undefined || mentah === '') return { nilai: null };
  if (typeof mentah === 'number') {
    if (!Number.isFinite(mentah)) return { nilai: null, galat: 'bukan angka' };
    return { nilai: new Prisma.Decimal(String(mentah)).toDecimalPlaces(2) };
  }
  const t = teksSel(mentah).replace(/\s/g, '');
  if (t === '') return { nilai: null };
  if (!/^-?\d{1,16}(\.\d+)?$/.test(t)) return { nilai: null, galat: `"${t}" bukan angka` };
  return { nilai: new Prisma.Decimal(t).toDecimalPlaces(2) };
}

/** Membaca berkas `.xlsx` hasil ekspor (atau salinannya yang disunting) menjadi baris. */
export async function bacaAnggaranXlsx(isi: Buffer): Promise<HasilBaca> {
  const buku = new ExcelJS.Workbook();
  await buku.xlsx.load(isi as unknown as ArrayBuffer);
  const hasil: HasilBaca = { baris: [], lembarTakDikenal: [], lembarTanpaKepala: [] };
  buku.eachSheet((s) => {
    const nama = s.name.trim().toLowerCase();
    const lama = NAMA_LEMBAR_LAMA[nama];
    const def = LEMBAR_ANGGARAN.find((l) =>
      lama ? l.bagian === lama : l.nama.toLowerCase() === nama,
    );
    if (!def) {
      hasil.lembarTakDikenal.push(s.name);
      return;
    }
    // Baris kepala dicari (bukan diasumsikan) agar berkas yang digeser tetap terbaca.
    let kepala = 0;
    for (let r = 1; r <= Math.min(s.rowCount, 15); r++) {
      if (teksSel(s.getRow(r).getCell(KOLOM_KODE).value).toLowerCase() === 'kode akun') {
        kepala = r;
        break;
      }
    }
    if (kepala === 0) {
      hasil.lembarTanpaKepala.push(s.name);
      return;
    }
    for (let r = kepala + 1; r <= s.rowCount; r++) {
      const row = s.getRow(r);
      const kode = teksSel(row.getCell(KOLOM_KODE).value);
      if (kode === '') continue;
      const bulan: (Prisma.Decimal | null)[] = [];
      const galatSel: string[] = [];
      for (let m = 0; m < 12; m++) {
        const h = nilaiSel(row.getCell(KOLOM_BULAN_PERTAMA + m).value);
        bulan.push(h.nilai);
        if (h.galat) galatSel.push(`${BULAN_PANJANG[m]}: ${h.galat}`);
      }
      hasil.baris.push({
        lembar: s.name,
        bagian: def.bagian,
        baris: r,
        kode,
        kategoriMentah: teksSel(row.getCell(KOLOM_KATEGORI).value),
        bulan,
        galatSel,
      });
    }
  });
  return hasil;
}

/** Mengenali kategori dari nama tampilan atau kode (`contracted`). */
export function kategoriDariTeks(t: string): KategoriPendapatan | null {
  const n = t.trim().toLowerCase();
  if (n === '') return null;
  for (const k of KATEGORI_PENDAPATAN) {
    if (k === n || NAMA_KATEGORI[k].toLowerCase() === n) return k;
  }
  return null;
}
