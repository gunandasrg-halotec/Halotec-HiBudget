/**
 * Perhitungan Dasbor (US-53…US-55, FR-46…FR-57) — fungsi murni atas `Prisma.Decimal` agar
 * dapat diuji satuan (SRS-T01). Mengikuti `P.dasbor` pada mockup v1.0.
 *
 * Anggaran dijumlah atas seluruh bulan periode; realisasi hanya atas bulan yang datanya
 * tersedia (`terealisasi`); serapan dihitung terhadap anggaran periode penuh (RUL-26, FR-57).
 */
import { Prisma } from '@prisma/client';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

/** Nilai 12 bulan (indeks 0 = Januari) dijumlah atas daftar bulan 1..12. */
export function jumlahAtas(nilai: readonly D[], bulan: readonly number[]): D {
  return bulan.reduce((s, b) => s.add(nilai[b - 1] ?? NOL), NOL);
}

const uang = (v: D): string => v.toFixed(2);
/** Deret per bulan periode; bulan yang belum terealisasi `null` (bukan 0, FR-53). */
function deretPeriode(
  nilai: readonly D[],
  bulan: readonly number[],
  terealisasi: readonly number[] | null,
): (string | null)[] {
  return bulan.map((b) =>
    terealisasi === null || terealisasi.includes(b) ? uang(nilai[b - 1] ?? NOL) : null,
  );
}

// ── US-53 — Pendapatan (FR-47) ────────────────────────────────────────────────

export interface MasukanPendapatan {
  /** Bulan periode (1..12) dan bagian yang terealisasi. */
  bulan: readonly number[];
  terealisasi: readonly number[];
  /** Bulan terealisasi sampai akhir periode (termasuk sebelum periode), untuk piutang (RUL-21). */
  terealisasiSampaiAkhir: readonly number[];
  /** Seluruhnya 12 bulan. */
  anggaran: readonly D[];
  invoice: readonly D[];
  /** Kas dari pembayaran invoice yang terbit tahun ini / tahun lalu (RUL-27). */
  kasIni: readonly D[];
  kasLalu: readonly D[];
  /** Piutang awal tahun (`ar_open`), 0 bila belum ada potret. */
  piutangAwal: D;
}

export interface HasilPendapatan {
  /** Per bulan periode. */
  anggaran: string[];
  invoice: (string | null)[];
  kasIni: (string | null)[];
  kasLalu: (string | null)[];
  anggaranPeriode: string;
  /** `null` bila periode belum punya realisasi (FR-53). */
  pendapatan: string | null;
  omzet: string | null;
  omzetTahunIni: string | null;
  omzetTahunLalu: string | null;
  /** RUL-21 — piutang terbuka akhir periode. */
  piutangAkhir: string | null;
  piutangAwal: string;
  /** Pendapatan ÷ anggaran periode penuh (RUL-26); `null` bila tak dapat dihitung. */
  rasioPendapatan: number | null;
  /** Kas tahun ini ÷ invoice periode ini. */
  rasioTertagih: number | null;
}

const rasio = (a: D, b: D): number | null => (b.isZero() ? null : a.div(b).toNumber());

export function hitungPendapatan(m: MasukanPendapatan): HasilPendapatan {
  const ada = m.terealisasi.length > 0;
  const anggaranPeriode = jumlahAtas(m.anggaran, m.bulan);
  const inv = jumlahAtas(m.invoice, m.terealisasi);
  const ini = jumlahAtas(m.kasIni, m.terealisasi);
  const lalu = jumlahAtas(m.kasLalu, m.terealisasi);
  // RUL-21 — seluruh bulan terealisasi sampai akhir periode, termasuk yang sebelum periode.
  const piutang = m.piutangAwal
    .add(jumlahAtas(m.invoice, m.terealisasiSampaiAkhir))
    .sub(jumlahAtas(m.kasIni, m.terealisasiSampaiAkhir))
    .sub(jumlahAtas(m.kasLalu, m.terealisasiSampaiAkhir));
  return {
    anggaran: m.bulan.map((b) => uang(m.anggaran[b - 1] ?? NOL)),
    invoice: deretPeriode(m.invoice, m.bulan, m.terealisasi),
    kasIni: deretPeriode(m.kasIni, m.bulan, m.terealisasi),
    kasLalu: deretPeriode(m.kasLalu, m.bulan, m.terealisasi),
    anggaranPeriode: uang(anggaranPeriode),
    pendapatan: ada ? uang(inv) : null,
    omzet: ada ? uang(ini.add(lalu)) : null,
    omzetTahunIni: ada ? uang(ini) : null,
    omzetTahunLalu: ada ? uang(lalu) : null,
    piutangAkhir: ada ? uang(piutang) : null,
    piutangAwal: uang(m.piutangAwal),
    rasioPendapatan: ada ? rasio(inv, anggaranPeriode) : null,
    rasioTertagih: ada ? rasio(ini, inv) : null,
  };
}

// ── Kategori pendapatan ───────────────────────────────────────────────────────

export interface KategoriDasbor {
  kategori: string;
  anggaran: string;
  invoice: string | null;
  kas: string | null;
  rasioInvoice: number | null;
  rasioKas: number | null;
}

export function hitungKategori(
  kategori: string,
  bulan: readonly number[],
  terealisasi: readonly number[],
  anggaran: readonly D[],
  invoice: readonly D[],
  kas: readonly D[],
): KategoriDasbor {
  const a = jumlahAtas(anggaran, bulan);
  const ada = terealisasi.length > 0 && !a.isZero();
  const i = jumlahAtas(invoice, terealisasi);
  const k = jumlahAtas(kas, terealisasi);
  return {
    kategori,
    anggaran: uang(a),
    invoice: ada ? uang(i) : null,
    kas: ada ? uang(k) : null,
    rasioInvoice: ada ? rasio(i, a) : null,
    rasioKas: ada ? rasio(k, a) : null,
  };
}
