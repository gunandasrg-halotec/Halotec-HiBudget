/**
 * Pembaca Umur Hutang (Aged Payables) Mekari Jurnal — CSV (US-39, ENT-33, FR-35a).
 *
 * Bentuknya sepadan dengan umur piutang: **per pemasok**, belum per nomor tagihan.
 * Kolom: `<pemasok>` · `Total` · `1 - 30 Hari` · `31 - 60 Hari` · `61 - 90 Hari` · `> 90 Hari`.
 * Judul kolom pemasok pada ekspor Jurnal saat ini rusak ("Translation missing:
 * id.reports.aged-receivable.vendor-label"), karena itu kolom pertama dipakai apa pun namanya.
 * Ekspor per 30/11/2026 hanya berisi baris kepala — hasilnya daftar kosong.
 */
import { parse } from 'csv-parse/sync';
import { NOL, Uang } from './tipe.js';

export interface HutangPemasok {
  pemasok: string;
  total: Uang;
  umur1Sd30: Uang;
  umur31Sd60: Uang;
  umur61Sd90: Uang;
  umurLebih90: Uang;
}

function angka(nilai: string | undefined): Uang {
  const bersih = (nilai ?? '').trim();
  return bersih === '' ? NOL : new Uang(bersih);
}

export function uraiUmurHutang(isi: string): { baris: HutangPemasok[]; total: Uang } {
  const rekaman = parse(isi, {
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
  }) as string[][];

  const [kepala, ...data] = rekaman;
  if (!kepala) return { baris: [], total: NOL };
  const cari = (nama: string) => kepala.findIndex((k) => k.trim() === nama);
  const iTotal = cari('Total');
  const i30 = cari('1 - 30 Hari');
  const i60 = cari('31 - 60 Hari');
  const i90 = cari('61 - 90 Hari');
  const iLebih = cari('> 90 Hari');
  const ambil = (r: string[], i: number) => (i < 0 ? NOL : angka(r[i]));

  const baris: HutangPemasok[] = [];
  let total = NOL;
  for (const r of data) {
    const pemasok = (r[0] ?? '').trim();
    // Baris jumlah di kaki laporan bukan pemasok.
    if (!pemasok || /^total$/i.test(pemasok)) continue;
    const nilai = ambil(r, iTotal);
    total = total.plus(nilai);
    baris.push({
      pemasok,
      total: nilai,
      umur1Sd30: ambil(r, i30),
      umur31Sd60: ambil(r, i60),
      umur61Sd90: ambil(r, i90),
      umurLebih90: ambil(r, iLebih),
    });
  }
  return { baris, total };
}
