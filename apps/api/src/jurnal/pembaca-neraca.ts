/**
 * Pembaca neraca (Balance Sheet) Mekari Jurnal — CSV.
 *
 * Kolom: `Nomor Akun` · `Akun` · `<tanggal>`. Nomor akun dapat membawa tab di belakangnya.
 * Dipakai sebagai kontrol rekonsiliasi terhadap hasil urai buku besar (SRS-T04).
 */
import { parse } from 'csv-parse/sync';
import { NOL, Uang } from './tipe.js';

export interface BarisNeraca {
  kodeAkun: string;
  namaAkun: string;
  saldo: Uang;
}

export function uraiNeraca(isi: string): {
  tanggal: string;
  baris: BarisNeraca[];
  saldo: Map<string, Uang>;
} {
  const rekaman = parse(isi, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
  }) as Record<string, string>[];

  const kolom = Object.keys(rekaman[0] ?? {});
  const kolomTanggal = kolom[2] ?? '';

  const baris: BarisNeraca[] = [];
  const saldo = new Map<string, Uang>();

  for (const r of rekaman) {
    const kodeAkun = (r['Nomor Akun'] ?? '').replace(/\s+/g, '');
    if (!/^\d-\d+$/.test(kodeAkun)) continue;

    const mentah = (r[kolomTanggal] ?? '').trim();
    const nilai = mentah === '' ? NOL : new Uang(mentah);

    baris.push({ kodeAkun, namaAkun: (r['Akun'] ?? '').trim(), saldo: nilai });
    saldo.set(kodeAkun, nilai);
  }

  return { tanggal: kolomTanggal, baris, saldo };
}
