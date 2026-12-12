/**
 * Pembaca Umur Piutang (Aged Receivables) Mekari Jurnal — CSV.
 *
 * Ekspor yang tersedia baru **per pelanggan**, belum per nomor invoice
 * (`ar_open.granularity = 'customer'`, ENT-32, FR-14e, RSK-02).
 * Kolom: `Customer` · `Total` · `1 - 30 Hari` · `31 - 60 Hari` · `61 - 90 Hari` · `> 90 Hari`.
 */
import { parse } from 'csv-parse/sync';
import { NOL, Uang } from './tipe.js';

export interface PiutangPelanggan {
  pelanggan: string;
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

export function uraiUmurPiutang(isi: string): {
  baris: PiutangPelanggan[];
  total: Uang;
} {
  const rekaman = parse(isi, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
  }) as Record<string, string>[];

  const baris: PiutangPelanggan[] = [];
  let total = NOL;

  for (const r of rekaman) {
    const pelanggan = (r['Customer'] ?? '').trim();
    if (!pelanggan) continue;

    const nilai = angka(r['Total']);
    total = total.plus(nilai);

    baris.push({
      pelanggan,
      total: nilai,
      umur1Sd30: angka(r['1 - 30 Hari']),
      umur31Sd60: angka(r['31 - 60 Hari']),
      umur61Sd90: angka(r['61 - 90 Hari']),
      umurLebih90: angka(r['> 90 Hari']),
    });
  }

  return { baris, total };
}
