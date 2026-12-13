/**
 * Pengeluaran kas dari anggaran tahunan lewat Aturan Waktu Kas (US-40, FR-14f bag. 2–3, FR-17,
 * RUL-05, RUL-06, RUL-09, BR-19). Fungsi murni atas `Prisma.Decimal` (SRS-T01).
 *
 * - RUL-05: pengeluaran kas bulan m dari aturan r = Σ akrual akun yang dicakup r pada bulan
 *   sumber; bulan sumber = m untuk `ini_*`, m−1 untuk `nxt_*` (varian minggu/rata sama di
 *   tingkat bulan). `nonkas` tidak pernah menjadi kas.
 * - Januari pada `nxt_*` memakai akrual Desember tahun sebelumnya bila tersedia; selain itu nol
 *   (kewajiban tahun lalu datang dari `ap_open`/D1, BR-19).
 * - Akrual Desember tahun berjalan pada `nxt_*` tidak masuk tahun ini; nilainya menjadi memo
 *   "Hutang & kewajiban akhir tahun — dibayar tahun+1" (`hutangAkhirTahun`, dipakai US-41).
 * - Akun yang dicakup lebih dari satu aturan (FR-17a hanya memperingatkan) dihitung sekali, pada
 *   aturan pertama menurut `sort`.
 * - RUL-06: akun biaya beranggaran yang tidak tercakup aturan mana pun tidak dihitung.
 * - D3 (RUL-09): total CAPEX per bulan digeser menurut aturan `is_capex`; tanpa aturan CAPEX
 *   aktif, bulan yang sama.
 */
import { Prisma } from '@prisma/client';
import type { WaktuKas } from '@hibudget/shared';
import { nolBulan } from './hitung.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export interface AturanHitung {
  id: string;
  label: string;
  timing: WaktuKas;
  isCapex: boolean;
  /** Akun yang dicakup (kosong untuk aturan CAPEX). */
  akunIds: readonly string[];
}

export interface MasukanBiayaKas {
  /** Aturan aktif, sudah urut `sort`. */
  aturan: readonly AturanHitung[];
  /** Akrual tahun berjalan per akun biaya: 12 nilai bulan. */
  akrual: ReadonlyMap<string, readonly D[]>;
  /** Akrual tahun sebelumnya per akun (hanya Desember dipakai); `null` bila tidak tersedia. */
  akrualLalu?: ReadonlyMap<string, readonly D[]> | null;
  /** Total CAPEX tahun berjalan per bulan. */
  capex?: readonly D[];
  /** Total CAPEX tahun sebelumnya per bulan; `null` bila tidak tersedia. */
  capexLalu?: readonly D[] | null;
}

export interface KasAturan {
  aturan: AturanHitung;
  bulan: D[];
}

export interface HasilBiayaKas {
  /** Satu entri per aturan kas (bukan CAPEX, bukan `nonkas`), urut seperti masukan. */
  d2: KasAturan[];
  /** D3 — CAPEX menurut aturan `is_capex`. */
  d3: D[];
  /** RUL-06 — akun beranggaran (bukan nol) yang tidak tercakup aturan mana pun. */
  tanpaAturan: string[];
  /** FR-17a — akun beranggaran yang dicakup lebih dari satu aturan (dihitung pada yang pertama). */
  ganda: string[];
}

export const adalahNonKas = (t: WaktuKas): boolean => t === 'nonkas';
export const adalahBulanBerikut = (t: WaktuKas): boolean => t.startsWith('nxt_');

/**
 * RUL-05 — menggeser deret akrual 12 bulan menjadi deret kas menurut waktu kas.
 * `desemberLalu` = akrual Desember tahun sebelumnya (untuk Januari pada `nxt_*`).
 */
export function geserKas(akrual: readonly D[], timing: WaktuKas, desemberLalu?: D | null): D[] {
  if (adalahNonKas(timing)) return nolBulan();
  if (!adalahBulanBerikut(timing)) return Array.from({ length: 12 }, (_, i) => akrual[i] ?? NOL);
  return Array.from({ length: 12 }, (_, i) =>
    i === 0 ? (desemberLalu ?? NOL) : (akrual[i - 1] ?? NOL),
  );
}

const jumlahAkun = (akunIds: readonly string[], akrual: ReadonlyMap<string, readonly D[]>): D[] => {
  const hasil = nolBulan();
  for (const id of akunIds) {
    const d = akrual.get(id);
    if (!d) continue;
    for (let i = 0; i < 12; i++) hasil[i] = hasil[i]!.add(d[i] ?? NOL);
  }
  return hasil;
};

const adaNilai = (d: readonly D[] | undefined) => !!d && d.some((v) => !v.isZero());

/**
 * Pembagian akun ke aturan: tiap akun milik aturan non-CAPEX pertama (menurut urutan masukan)
 * yang mencakupnya. Mengembalikan peta aturan → akun miliknya dan daftar akun ganda.
 */
export function bagiAkun(aturan: readonly AturanHitung[]): {
  milik: Map<string, string[]>;
  ganda: Set<string>;
} {
  const pemilik = new Map<string, string>();
  const ganda = new Set<string>();
  const milik = new Map<string, string[]>();
  for (const r of aturan) {
    if (r.isCapex) continue;
    milik.set(r.id, []);
    for (const a of new Set(r.akunIds)) {
      if (pemilik.has(a)) {
        ganda.add(a);
        continue;
      }
      pemilik.set(a, r.id);
      milik.get(r.id)!.push(a);
    }
  }
  return { milik, ganda };
}

const aturanCapex = (aturan: readonly AturanHitung[]) => aturan.find((r) => r.isCapex);

/** D2 dan D3 tahun berjalan (RUL-05, RUL-06, RUL-09). */
export function hitungBiayaKas(m: MasukanBiayaKas): HasilBiayaKas {
  const { milik, ganda } = bagiAkun(m.aturan);
  const d2: KasAturan[] = [];
  for (const r of m.aturan) {
    if (r.isCapex || adalahNonKas(r.timing)) continue;
    const akun = milik.get(r.id) ?? [];
    const desLalu = m.akrualLalu ? jumlahAkun(akun, m.akrualLalu)[11]! : null;
    d2.push({ aturan: r, bulan: geserKas(jumlahAkun(akun, m.akrual), r.timing, desLalu) });
  }

  const capex = aturanCapex(m.aturan);
  const d3 = geserKas(m.capex ?? nolBulan(), capex?.timing ?? 'ini_w2', m.capexLalu?.[11] ?? null);

  const tercakup = new Set([...milik.values()].flat());
  const beranggaran = [...m.akrual.entries()].filter(([, d]) => adaNilai(d)).map(([id]) => id);
  return {
    d2,
    d3,
    tanpaAturan: beranggaran.filter((id) => !tercakup.has(id)),
    ganda: beranggaran.filter((id) => ganda.has(id)),
  };
}

export interface HutangAkhirTahun {
  /** Aturan `nxt_*` (termasuk CAPEX bila `nxt_*`) beserta akrual Desembernya. */
  perAturan: { aturan: AturanHitung; nilai: D }[];
  total: D;
}

/**
 * Akrual Desember tahun berjalan yang dibayar tahun berikutnya (aturan `nxt_*`), untuk memo
 * "Hutang & kewajiban akhir tahun — dibayar tahun+1" (US-41, BR-19). Nilai ini tidak masuk
 * pengeluaran kas tahun berjalan.
 */
export function hutangAkhirTahun(m: MasukanBiayaKas): HutangAkhirTahun {
  const { milik } = bagiAkun(m.aturan);
  const perAturan: HutangAkhirTahun['perAturan'] = [];
  for (const r of m.aturan) {
    if (!adalahBulanBerikut(r.timing)) continue;
    const nilai = r.isCapex
      ? (m.capex?.[11] ?? NOL)
      : jumlahAkun(milik.get(r.id) ?? [], m.akrual)[11]!;
    perAturan.push({ aturan: r, nilai });
  }
  return { perAturan, total: perAturan.reduce((s, x) => s.add(x.nilai), NOL) };
}
