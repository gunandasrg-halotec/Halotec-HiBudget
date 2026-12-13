/**
 * Lembar anggaran kas bulanan untuk diekspor (US-46, API-26, FR-23, K-22). Fungsi murni yang
 * menyusun satu model lembar dari jawaban API-22 (`RincianAnggaranKas`) supaya PDF dan XLSX
 * memuat isi yang sama dengan layar: A saldo awal, B penerimaan, C kas tersedia, D pengeluaran,
 * E saldo akhir; kolom Mg 1–4, Total bulan, Dari kas tahunan, Selisih. Angka dalam juta rupiah
 * satu desimal (SRS-U07).
 */
import { BULAN_PANJANG, NAMA_STATUS_KAS, formatJutaRp } from '@hibudget/shared';
import type { RincianAnggaranKas } from './tipe.js';

export type JenisBarisLembar = 'grup' | 'bagian' | 'baris' | 'jumlah' | 'sorot';

export interface BarisLembar {
  jenis: JenisBarisLembar;
  /** Sel teks: uraian, sumber, Mg 1–4, total, dari kas tahunan, selisih. */
  sel: string[];
}

export interface Lembar {
  judul: string;
  subjudul: string;
  kolom: string[];
  baris: BarisLembar[];
  catatan: string[];
  /** Kolom tanda tangan (K-22): penyiap, GAF Manajer, Direktur. */
  tandaTangan: { jabatan: string; peran: string }[];
}

export const KOLOM_LEMBAR = [
  'Uraian',
  'Sumber',
  'Mg 1',
  'Mg 2',
  'Mg 3',
  'Mg 4',
  'Total bulan',
  'Dari kas tahunan',
  'Selisih',
] as const;

const SUMBER: Record<string, string> = { anggaran: 'ANGGARAN', jurnal: 'JURNAL', manual: 'MANUAL' };
const j = (v: string | number): string => formatJutaRp(v);

export function namaBerkas(year: number, month: number, ekstensi: string): string {
  return `anggaran-kas-${year}-${String(month).padStart(2, '0')}.${ekstensi}`;
}

export function susunLembar(d: RincianAnggaranKas, dicetak: Date): Lembar {
  const bulan = BULAN_PANJANG[d.month - 1] ?? `bulan ${d.month}`;
  const kosong = ['', '', '', '', '', '', '', ''];
  const baris: BarisLembar[] = [];
  const jumlah = (uraian: string, nilai: string[], total: string, jenis: JenisBarisLembar) =>
    baris.push({ jenis, sel: [uraian, '', ...nilai.map(j), j(total), '', ''] });

  jumlah(
    'A. SALDO AWAL',
    d.minggu.map((m) => m.awal),
    d.saldoAwalBulan,
    'grup',
  );
  baris.push({ jenis: 'bagian', sel: ['B. PENERIMAAN', ...kosong] });
  const rincian = (b: RincianAnggaranKas['penerimaan'][number]): BarisLembar => ({
    jenis: b.diLuarAnggaran || (b.selisih !== null && Number(b.selisih) !== 0) ? 'sorot' : 'baris',
    sel: [
      b.diLuarAnggaran ? `${b.label} (di luar anggaran)` : b.label,
      `${SUMBER[b.sumber] ?? b.sumber}${b.keterangan ? ` · ${b.keterangan}` : ''}`,
      ...b.minggu.map(j),
      j(b.total),
      b.dariKasTahunan !== null ? j(b.dariKasTahunan) : '—',
      b.selisih !== null ? (Number(b.selisih) !== 0 ? j(b.selisih) : '0,0') : '',
    ],
  });
  baris.push(...d.penerimaan.map(rincian));
  jumlah(
    'TOTAL PENERIMAAN',
    d.minggu.map((m) => m.penerimaan),
    d.totalPenerimaan,
    'jumlah',
  );
  jumlah(
    'C. TOTAL KAS TERSEDIA',
    d.minggu.map((m) => m.tersedia),
    d.minggu[3]?.tersedia ?? '0',
    'grup',
  );
  baris.push({ jenis: 'bagian', sel: ['D. PENGELUARAN', ...kosong] });
  baris.push(...d.pengeluaran.map(rincian));
  jumlah(
    'TOTAL PENGELUARAN',
    d.minggu.map((m) => m.pengeluaran),
    d.totalPengeluaran,
    'jumlah',
  );
  jumlah(
    'E. SALDO AKHIR',
    d.minggu.map((m) => m.akhir),
    d.saldoAkhirBulan,
    'grup',
  );

  const catatan = [
    'Rupiah juta. Baris kuning: total berbeda dari nilai turunan anggaran tahunan (BR-13).',
    `Baris manual dilaporkan sebagai "di luar anggaran" (FR-21): total ${j(d.totalDiLuarAnggaran)}.`,
  ];
  return {
    judul: `Anggaran Kas ${bulan} ${d.year}`,
    subjudul: `Status: ${NAMA_STATUS_KAS[d.status]} · dicetak ${dicetak.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })}`,
    kolom: [...KOLOM_LEMBAR],
    baris,
    catatan,
    tandaTangan: [
      { jabatan: 'Disiapkan oleh', peran: 'Asisten Manajer Finance' },
      { jabatan: 'Disetujui oleh', peran: 'GAF Manajer' },
      { jabatan: 'Disetujui oleh', peran: 'Direktur' },
    ],
  };
}
