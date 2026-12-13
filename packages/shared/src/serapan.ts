// Ambang serapan (US-56, K-23, RUL-22, FR-43) dan filter periode (RUL-26, FR-57).
//
// Dipakai bersama oleh API dan web agar Dasbor (US-53/54), Anggaran vs Realisasi (US-57)
// dan laporan lain memberi warna yang sama. Fungsi murni atas `number`: serapan hanya
// penanda tampilan; nilai uang yang mengikat tetap dihitung di API dengan desimal.

/** Warna ambang serapan: `<70%` merah, `70–90%` kuning, `>90%` hijau (K-23). */
export type WarnaSerapan = 'merah' | 'kuning' | 'hijau';

export const BATAS_SERAPAN_MERAH = 0.7;
export const BATAS_SERAPAN_HIJAU = 0.9;
export const BATAS_PERINGATAN_SERAPAN = 0.5;

export interface HasilSerapan {
  /** Rasio (0,72 = 72%); `null` bila tidak dapat dihitung — ditampilkan "—", bukan 0% (RUL-22). */
  rasio: number | null;
  warna: WarnaSerapan | null;
  /** Peringatan "serapan rendah" bila `< 50%` (K-23). */
  peringatan: boolean;
}

/** Warna dari rasio serapan; `null` bila rasio tidak ada (mockup `srpBand`). */
export function warnaSerapan(rasio: number | null): WarnaSerapan | null {
  if (rasio === null || !Number.isFinite(rasio)) return null;
  if (rasio < BATAS_SERAPAN_MERAH) return 'merah';
  if (rasio <= BATAS_SERAPAN_HIJAU) return 'kuning';
  return 'hijau';
}

/** Peringatan serapan rendah (mockup `srpLow`). */
export function serapanRendah(rasio: number | null): boolean {
  return rasio !== null && Number.isFinite(rasio) && rasio < BATAS_PERINGATAN_SERAPAN;
}

/**
 * RUL-22 — `serapan = realisasi ÷ anggaran`. Pembagi nol atau realisasi yang belum ada
 * (`null`, mis. ditutup gerbang RUL-25) menghasilkan rasio `null`, bukan 0%.
 */
export function hitungSerapan(
  realisasi: number | null | undefined,
  anggaran: number | null | undefined,
): HasilSerapan {
  if (realisasi == null || anggaran == null || anggaran === 0) {
    return { rasio: null, warna: null, peringatan: false };
  }
  const rasio = realisasi / anggaran;
  return { rasio, warna: warnaSerapan(rasio), peringatan: serapanRendah(rasio) };
}

// ── RUL-26 — filter periode ───────────────────────────────────────────────────

export const KODE_PERIODE = ['tahun', 'kw1', 'kw2', 'kw3', 'kw4', 'sem1', 'sem2'] as const;
export type KodePeriode = (typeof KODE_PERIODE)[number];

export interface DefinisiPeriode {
  kode: KodePeriode;
  label: string;
  /** Bulan awal dan akhir, 1..12, inklusif. */
  dari: number;
  sampai: number;
}

export const PERIODE: readonly DefinisiPeriode[] = [
  { kode: 'tahun', label: '1 Tahun', dari: 1, sampai: 12 },
  { kode: 'kw1', label: 'Kwartal 1', dari: 1, sampai: 3 },
  { kode: 'kw2', label: 'Kwartal 2', dari: 4, sampai: 6 },
  { kode: 'kw3', label: 'Kwartal 3', dari: 7, sampai: 9 },
  { kode: 'kw4', label: 'Kwartal 4', dari: 10, sampai: 12 },
  { kode: 'sem1', label: 'Semester 1', dari: 1, sampai: 6 },
  { kode: 'sem2', label: 'Semester 2', dari: 7, sampai: 12 },
];

export function adalahKodePeriode(nilai: string): nilai is KodePeriode {
  return (KODE_PERIODE as readonly string[]).includes(nilai);
}

export function definisiPeriode(kode: KodePeriode): DefinisiPeriode {
  return PERIODE.find((p) => p.kode === kode)!;
}

/** Bulan (1..12) yang tercakup periode. */
export function bulanPeriode(kode: KodePeriode): number[] {
  const { dari, sampai } = definisiPeriode(kode);
  return Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i);
}

/**
 * RUL-26 — membagi bulan periode menjadi yang realisasinya tersedia dan yang belum.
 * `tersedia(bulan)` biasanya gerbang RUL-25 ditambah ada-tidaknya data. Anggaran selalu
 * dijumlah atas `bulan` penuh; realisasi hanya atas `terealisasi`.
 */
export function bagiPeriode(
  kode: KodePeriode,
  tersedia: (bulan: number) => boolean,
): { bulan: number[]; terealisasi: number[]; status: 'penuh' | 'sebagian' | 'kosong' } {
  const bulan = bulanPeriode(kode);
  const terealisasi = bulan.filter(tersedia);
  const status =
    terealisasi.length === 0
      ? 'kosong'
      : terealisasi.length === bulan.length
        ? 'penuh'
        : 'sebagian';
  return { bulan, terealisasi, status };
}
