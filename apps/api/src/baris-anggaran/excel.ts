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
  kurangiUang,
  type BagianAkun,
  type KategoriPendapatan,
} from '@hibudget/shared';
import type { TabAnggaran } from './baris-anggaran.service.js';

export interface DefLembar {
  bagian: BagianAkun;
  nama: string;
  /** US-96 — lembar HPP proyek (Kode Proyek · akun HPP · bulan); lembar lain: baris akun. */
  jenis?: 'hpp_proyek';
}

export const LEMBAR_ANGGARAN: DefLembar[] = [
  { bagian: 'pendapatan', nama: 'Target Penjualan' },
  { bagian: 'hpp', nama: 'HPP Proyek', jenis: 'hpp_proyek' },
  { bagian: 'hpp', nama: 'HPP Umum' },
  { bagian: 'opex', nama: 'Beban Operasional' },
  { bagian: 'lain', nama: 'Lain-lain' },
];

/** Lembar yang berisi baris akun (tab isian), tanpa lembar per proyek. */
export const LEMBAR_AKUN = LEMBAR_ANGGARAN.filter((l) => l.bagian !== 'pendapatan' && !l.jenis);

/** Nama lembar lama pada berkas ekspor sebelum Sprint 13; tetap dibaca saat impor. */
const NAMA_LEMBAR_LAMA: Record<string, string> = {
  pendapatan: 'Target Penjualan', // legacy-istilah-ok
  // US-96: lembar "HPP" pada berkas lama = HPP umum.
  hpp: 'HPP Umum',
};

/** Lembar HPP, Beban Operasional, dan Lain-lain: Kode Akun · Nama · Kategori · Lokasi · bulan. */
export const KOLOM_KODE = 1;
export const KOLOM_KATEGORI = 3;
export const KOLOM_BULAN_PERTAMA = 5;
/**
 * US-90 — lembar penjualan per proyek: Kode Proyek · Kode Akun · Nama Akun · Kategori · Lokasi ·
 * Januari…Desember · Total. Nilai bulan = nilai proyek (ENT-09), bukan baris akun.
 */
export const KOLOM_PENJUALAN = {
  proyek: 1,
  kode: 2,
  nama: 3,
  kategori: 4,
  bulanPertama: 6,
} as const;
/** US-96 — lembar HPP proyek: Kode Proyek · Kode Akun · Nama Akun · Nama Proyek · Januari…Desember · Total. */
export const KOLOM_HPP_PROYEK = {
  proyek: 1,
  kode: 2,
  nama: 3,
  namaProyek: 4,
  bulanPertama: 5,
} as const;
const BARIS_KEPALA = 4;
const MEREK = 'FFD52B39';
const FORMAT_RUPIAH = '#,##0.00;[Red]-#,##0.00';

/** Pendapatan terdiri atas kategori; akun lain memakai sel kosong. */
const NAMA_KATEGORI_BERKAS: Record<KategoriPendapatan, string> = NAMA_KATEGORI;

/** Satu proyek pada lembar penjualan (nilai proyek per bulan, ENT-09). */
export interface ProyekExcel {
  kode: string;
  nama: string;
  akunKode: string;
  akunNama: string;
  kategori: KategoriPendapatan;
  bulan: string[];
  /** US-96 — HPP proyek per akun HPP (ENT-09a). */
  hpp: { akunKode: string; akunNama: string; bulan: string[] }[];
}

export async function anggaranXlsx(
  tahun: number,
  versi: number,
  status: string,
  tab: TabAnggaran[],
  proyek: ProyekExcel[] = [],
): Promise<Buffer> {
  const buku = new ExcelJS.Workbook();
  buku.creator = 'HiBudget';
  for (const { bagian, nama, jenis } of LEMBAR_ANGGARAN) {
    if (bagian === 'pendapatan') {
      tulisLembarPenjualan(buku, nama, tahun, versi, status, proyek);
      continue;
    }
    if (jenis === 'hpp_proyek') {
      tulisLembarHppProyek(buku, nama, tahun, versi, status, proyek);
      continue;
    }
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
      // US-96: lembar HPP Umum hanya memuat bagian manual; proyeksi proyek ada di lembar HPP Proyek.
      const bulanSel =
        bagian === 'hpp'
          ? b.bulan.map((v, i) => kurangiUang(v, b.bulanProyek?.[i] ?? '0.00'))
          : b.bulan;
      const r = s.addRow([
        b.code,
        b.name,
        b.category ? NAMA_KATEGORI_BERKAS[b.category] : '',
        b.location === 'medan' ? 'Medan' : b.location === 'jakarta' ? 'Jakarta' : 'Umum',
        ...bulanSel.map((v) => Number(v)),
        null,
      ]);
      const total = KOLOM_BULAN_PERTAMA + 12;
      r.getCell(total).value = {
        formula: `SUM(${colHuruf(KOLOM_BULAN_PERTAMA)}${r.number}:${colHuruf(total - 1)}${r.number})`,
        result: bulanSel.reduce((t, v) => t + Number(v), 0),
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

function tulisLembarPenjualan(
  buku: ExcelJS.Workbook,
  nama: string,
  tahun: number,
  versi: number,
  status: string,
  proyek: ProyekExcel[],
): void {
  const K = KOLOM_PENJUALAN;
  const s = buku.addWorksheet(nama, {
    views: [{ state: 'frozen', xSplit: 5, ySplit: BARIS_KEPALA }],
  });
  s.addRow([`Anggaran Tahunan ${tahun} — ${nama}`]).font = { bold: true, size: 14 };
  s.addRow([
    `Versi ${versi} (${status}). Nilai dalam rupiah penuh = nilai proyek per bulan. Hanya sel Januari–Desember yang dibaca saat impor; jangan ubah kode proyek, kode akun, atau kategori (kategori diubah di Proyek & Kategori). Target Penjualan diisi Direktur di aplikasi, bukan di berkas ini.`,
  ]).font = { color: { argb: 'FF666666' } };
  s.addRow([]);
  const kepala = s.addRow([
    'Kode Proyek',
    'Kode Akun',
    'Nama Akun',
    'Kategori',
    'Nama Proyek',
    ...BULAN_PANJANG,
    'Total',
  ]);
  kepala.eachCell((c, i) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MEREK } };
    c.alignment = { horizontal: i >= K.bulanPertama ? 'right' : 'left' };
  });
  const total = K.bulanPertama + 12;
  for (const p of proyek) {
    const r = s.addRow([
      p.kode,
      p.akunKode,
      p.akunNama,
      NAMA_KATEGORI_BERKAS[p.kategori],
      p.nama,
      ...p.bulan.map((v) => Number(v)),
      null,
    ]);
    r.getCell(total).value = {
      formula: `SUM(${colHuruf(K.bulanPertama)}${r.number}:${colHuruf(total - 1)}${r.number})`,
      result: p.bulan.reduce((t, v) => t + Number(v), 0),
    };
    for (let c = K.bulanPertama; c <= total; c++) r.getCell(c).numFmt = FORMAT_RUPIAH;
  }
  s.getColumn(1).width = 12;
  s.getColumn(2).width = 12;
  s.getColumn(3).width = 34;
  s.getColumn(4).width = 26;
  s.getColumn(5).width = 30;
  for (let c = K.bulanPertama; c <= total; c++) s.getColumn(c).width = 16;
}

function tulisLembarHppProyek(
  buku: ExcelJS.Workbook,
  nama: string,
  tahun: number,
  versi: number,
  status: string,
  proyek: ProyekExcel[],
): void {
  const K = KOLOM_HPP_PROYEK;
  const s = buku.addWorksheet(nama, {
    views: [{ state: 'frozen', xSplit: 4, ySplit: BARIS_KEPALA }],
  });
  s.addRow([`Anggaran Tahunan ${tahun} — ${nama}`]).font = { bold: true, size: 14 };
  s.addRow([
    `Versi ${versi} (${status}). Nilai dalam rupiah penuh = HPP proyek per akun HPP (5-xxxxx, selain kelompok 5-40000) dan bulan, tanpa PPN. Untuk mengisi akun baru pada suatu proyek, tambahkan baris dengan Kode Proyek dan Kode Akun yang sama persis. Hanya sel Januari–Desember yang dibaca saat impor; sel kosong tidak diubah. HPP yang tidak melekat ke satu proyek diisi di lembar HPP Umum.`,
  ]).font = { color: { argb: 'FF666666' } };
  s.addRow([]);
  const kepala = s.addRow([
    'Kode Proyek',
    'Kode Akun',
    'Nama Akun',
    'Nama Proyek',
    ...BULAN_PANJANG,
    'Total',
  ]);
  kepala.eachCell((c, i) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MEREK } };
    c.alignment = { horizontal: i >= K.bulanPertama ? 'right' : 'left' };
  });
  const total = K.bulanPertama + 12;
  for (const p of proyek) {
    for (const h of p.hpp) {
      const r = s.addRow([p.kode, h.akunKode, h.akunNama, p.nama, ...h.bulan.map(Number), null]);
      r.getCell(total).value = {
        formula: `SUM(${colHuruf(K.bulanPertama)}${r.number}:${colHuruf(total - 1)}${r.number})`,
        result: h.bulan.reduce((t, v) => t + Number(v), 0),
      };
      for (let c = K.bulanPertama; c <= total; c++) r.getCell(c).numFmt = FORMAT_RUPIAH;
    }
  }
  s.getColumn(1).width = 34;
  s.getColumn(2).width = 12;
  s.getColumn(3).width = 34;
  s.getColumn(4).width = 30;
  for (let c = K.bulanPertama; c <= total; c++) s.getColumn(c).width = 16;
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
  /** US-96 — baris lembar HPP Proyek. */
  hppProyek?: boolean;
  /** Nomor baris pada lembar (mulai 1). */
  baris: number;
  kode: string;
  /** US-90 — Kode Proyek (hanya lembar penjualan). */
  kodeProyek?: string;
  kategoriMentah: string;
  /** 12 nilai bulan; `null` = sel kosong (tidak diubah); `'galat'` ditandai lewat `galatSel`. */
  bulan: (Prisma.Decimal | null)[];
  galatSel: string[];
}

export interface HasilBaca {
  baris: BarisExcel[];
  lembarTakDikenal: string[];
  lembarTanpaKepala: string[];
  /** US-90 / US-96 — lembar per proyek (penjualan, HPP proyek) tanpa kolom "Kode Proyek". */
  lembarTanpaKolomProyek: string[];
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
  const hasil: HasilBaca = {
    baris: [],
    lembarTakDikenal: [],
    lembarTanpaKepala: [],
    lembarTanpaKolomProyek: [],
  };
  buku.eachSheet((s) => {
    const nama = s.name.trim().toLowerCase();
    const alias = (NAMA_LEMBAR_LAMA[nama] ?? s.name).trim().toLowerCase();
    const def = LEMBAR_ANGGARAN.find((l) => l.nama.toLowerCase() === alias);
    if (!def) {
      hasil.lembarTakDikenal.push(s.name);
      return;
    }
    // Baris kepala dicari (bukan diasumsikan) agar berkas yang digeser tetap terbaca.
    const hppProyek = def.jenis === 'hpp_proyek';
    const penjualan = def.bagian === 'pendapatan';
    const perProyek = penjualan || hppProyek;
    let kepala = 0;
    let kolomProyek = false;
    for (let r = 1; r <= Math.min(s.rowCount, 15); r++) {
      const sel = teksSel(s.getRow(r).getCell(KOLOM_KODE).value).toLowerCase();
      if ((!hppProyek && sel === 'kode akun') || (perProyek && sel === 'kode proyek')) {
        kepala = r;
        kolomProyek = sel === 'kode proyek';
        break;
      }
    }
    if (kepala === 0) {
      hasil.lembarTanpaKepala.push(s.name);
      return;
    }
    if (perProyek && !kolomProyek) {
      hasil.lembarTanpaKolomProyek.push(s.name);
      return;
    }
    const kol = hppProyek
      ? {
          kode: KOLOM_HPP_PROYEK.kode,
          kategori: 0,
          bulan: KOLOM_HPP_PROYEK.bulanPertama,
        }
      : penjualan
        ? {
            kode: KOLOM_PENJUALAN.kode,
            kategori: KOLOM_PENJUALAN.kategori,
            bulan: KOLOM_PENJUALAN.bulanPertama,
          }
        : { kode: KOLOM_KODE, kategori: KOLOM_KATEGORI, bulan: KOLOM_BULAN_PERTAMA };
    for (let r = kepala + 1; r <= s.rowCount; r++) {
      const row = s.getRow(r);
      const kode = teksSel(row.getCell(kol.kode).value);
      const kodeProyek = perProyek ? teksSel(row.getCell(KOLOM_PENJUALAN.proyek).value) : '';
      if (kode === '' && kodeProyek === '') continue;
      const bulan: (Prisma.Decimal | null)[] = [];
      const galatSel: string[] = [];
      for (let m = 0; m < 12; m++) {
        const h = nilaiSel(row.getCell(kol.bulan + m).value);
        bulan.push(h.nilai);
        if (h.galat) galatSel.push(`${BULAN_PANJANG[m]}: ${h.galat}`);
      }
      hasil.baris.push({
        lembar: s.name,
        bagian: def.bagian,
        baris: r,
        kode,
        ...(perProyek ? { kodeProyek } : {}),
        ...(hppProyek ? { hppProyek: true } : {}),
        kategoriMentah: kol.kategori > 0 ? teksSel(row.getCell(kol.kategori).value) : '',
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
