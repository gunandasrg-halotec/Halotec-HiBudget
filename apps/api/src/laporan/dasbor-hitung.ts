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
  /** Total invoice termasuk PPN (K-53), 12 bulan. */
  invoice: readonly D[];
  /** Porsi PPN dalam invoice (K-54), 12 bulan; serapan dihitung dari invoice − PPN. */
  pajak: readonly D[];
  /** Kas dari pembayaran invoice yang terbit tahun ini / tahun lalu (RUL-27). */
  kasIni: readonly D[];
  kasLalu: readonly D[];
  /** Piutang awal tahun (`ar_open`), 0 bila belum ada potret. */
  piutangAwal: D;
  /** US-88 — Target Penjualan tahunan (tanpa PPN); `null` = belum diisi. */
  target: D | null;
}

export interface HasilPendapatan {
  /** Per bulan periode. */
  anggaran: string[];
  invoice: (string | null)[];
  kasIni: (string | null)[];
  kasLalu: (string | null)[];
  anggaranPeriode: string;
  /** Penjualan = total invoice termasuk PPN; `null` bila periode belum punya realisasi (FR-53). */
  pendapatan: string | null;
  /** Porsi PPN pada penjualan periode (K-54). */
  pajak: string | null;
  /** Penjualan tanpa PPN = dasar serapan (K-54). */
  pendapatanTanpaPpn: string | null;
  omzet: string | null;
  omzetTahunIni: string | null;
  omzetTahunLalu: string | null;
  /** RUL-21 — piutang terbuka akhir periode. */
  piutangAkhir: string | null;
  piutangAwal: string;
  /** US-88 — Target Penjualan tahunan (tanpa PPN); `null` = belum diisi. */
  target: string | null;
  /** US-88 B — penjualan tanpa PPN year-to-date (sampai akhir periode terpilih, bulan terealisasi). */
  penjualanTanpaPpnYtd: string | null;
  /**
   * US-88 B — serapan = penjualan tanpa PPN year-to-date ÷ Target Penjualan tahunan (RUL-22, K-54);
   * `null` bila target kosong/nol atau belum ada realisasi. Tidak ada serapan per bulan atau kategori.
   */
  rasioPendapatan: number | null;
  /** Kas tahun ini ÷ invoice periode ini. */
  rasioTertagih: number | null;
}

const rasio = (a: D, b: D): number | null => (b.isZero() ? null : a.div(b).toNumber());

export function hitungPendapatan(m: MasukanPendapatan): HasilPendapatan {
  const ada = m.terealisasi.length > 0;
  const anggaranPeriode = jumlahAtas(m.anggaran, m.bulan);
  const inv = jumlahAtas(m.invoice, m.terealisasi);
  const ppn = jumlahAtas(m.pajak, m.terealisasi);
  const dpp = inv.sub(ppn);
  // US-88 B: year-to-date = seluruh bulan terealisasi sampai akhir periode terpilih.
  const dppYtd = jumlahAtas(m.invoice, m.terealisasiSampaiAkhir).sub(
    jumlahAtas(m.pajak, m.terealisasiSampaiAkhir),
  );
  const adaYtd = m.terealisasiSampaiAkhir.length > 0;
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
    pajak: ada ? uang(ppn) : null,
    pendapatanTanpaPpn: ada ? uang(dpp) : null,
    omzet: ada ? uang(ini.add(lalu)) : null,
    omzetTahunIni: ada ? uang(ini) : null,
    omzetTahunLalu: ada ? uang(lalu) : null,
    piutangAkhir: ada ? uang(piutang) : null,
    piutangAwal: uang(m.piutangAwal),
    target: m.target?.toFixed(2) ?? null,
    penjualanTanpaPpnYtd: adaYtd ? uang(dppYtd) : null,
    rasioPendapatan: adaYtd && m.target ? rasio(dppYtd, m.target) : null,
    rasioTertagih: ada ? rasio(ini, inv) : null,
  };
}

// ── Kategori penjualan ───────────────────────────────────────────────────────

export interface KategoriDasbor {
  kategori: string;
  anggaran: string;
  invoice: string | null;
  kas: string | null;
}

/**
 * Per kategori hanya rencana (proyeksi nilai proyek), invoice, dan kas: tidak ada serapan per
 * kategori terhadap target (US-88 B).
 */
export function hitungKategori(
  kategori: string,
  bulan: readonly number[],
  terealisasi: readonly number[],
  anggaran: readonly D[],
  invoice: readonly D[],
  kas: readonly D[],
): KategoriDasbor {
  const a = jumlahAtas(anggaran, bulan);
  const ada = terealisasi.length > 0;
  return {
    kategori,
    anggaran: uang(a),
    invoice: ada ? uang(jumlahAtas(invoice, terealisasi)) : null,
    kas: ada ? uang(jumlahAtas(kas, terealisasi)) : null,
  };
}

// ── US-54 — Biaya dan laba (FR-48, FR-49, RUL-22, RUL-24, BR-15, BR-16, K-17) ─────────────

/** Satu akun biaya dengan nilai 12 bulan dan kelompoknya (ENT-04). */
export interface AkunBiaya {
  kelompok: { code: string; name: string };
  bulan: readonly D[];
}

export interface BarisKelompok {
  kode: string;
  nama: string;
  anggaran: string;
  /** `null` = belum ada realisasi pada periode (FR-53). */
  realisasi: string | null;
  rasio: number | null;
}

export interface BiayaDasbor {
  /** Per bulan periode. */
  anggaranBulan: string[];
  realisasiBulan: (string | null)[];
  anggaranPeriode: string;
  realisasi: string | null;
  rasio: number | null;
  kelompok: BarisKelompok[];
}

export interface HasilBiayaLaba {
  hpp: BiayaDasbor;
  opex: BiayaDasbor;
  /** Laba kotor = penjualan basis invoice tanpa PPN − HPP (RUL-24, K-54). */
  labaKotor: { anggaran: string; realisasi: string | null };
  /** Laba operasional = laba kotor − beban operasional (RUL-24). */
  labaOperasional: { anggaran: string; realisasi: string | null };
  /** HPP ÷ pendapatan dan beban operasional ÷ pendapatan, atas bulan terealisasi (FR-49). */
  rasioHppTerhadapPendapatan: number | null;
  rasioOpexTerhadapPendapatan: number | null;
}

export interface MasukanBiayaLaba {
  bulan: readonly number[];
  terealisasi: readonly number[];
  /** Target penjualan dan invoice (12 bulan). */
  pendapatanAnggaran: readonly D[];
  invoice: readonly D[];
  /** Porsi PPN dalam invoice (K-54), 12 bulan. */
  pajak: readonly D[];
  hpp: { anggaran: readonly AkunBiaya[]; realisasi: readonly AkunBiaya[] };
  opex: { anggaran: readonly AkunBiaya[]; realisasi: readonly AkunBiaya[] };
}

const tambah12 = (akun: readonly AkunBiaya[]): D[] =>
  Array.from({ length: 12 }, (_, i) => akun.reduce((s, a) => s.add(a.bulan[i] ?? NOL), NOL));

function hitungBiaya(
  bulan: readonly number[],
  terealisasi: readonly number[],
  anggaran: readonly AkunBiaya[],
  realisasi: readonly AkunBiaya[],
): BiayaDasbor {
  const ada = terealisasi.length > 0;
  const a12 = tambah12(anggaran);
  const r12 = tambah12(realisasi);
  const anggaranPeriode = jumlahAtas(a12, bulan);
  const real = jumlahAtas(r12, terealisasi);

  const peta = new Map<string, { nama: string; a: D; r: D }>();
  const tampung = (akun: readonly AkunBiaya[], bagian: 'a' | 'r', atas: readonly number[]) => {
    for (const x of akun) {
      const g = peta.get(x.kelompok.code) ?? { nama: x.kelompok.name, a: NOL, r: NOL };
      g[bagian] = g[bagian].add(jumlahAtas(x.bulan, atas));
      peta.set(x.kelompok.code, g);
    }
  };
  tampung(anggaran, 'a', bulan);
  tampung(realisasi, 'r', terealisasi);
  const kelompok = [...peta.entries()]
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([kode, g]): BarisKelompok => ({
      kode,
      nama: g.nama,
      anggaran: uang(g.a),
      realisasi: ada ? uang(g.r) : null,
      rasio: ada ? rasio(g.r, g.a) : null,
    }));

  return {
    anggaranBulan: bulan.map((b) => uang(a12[b - 1] ?? NOL)),
    realisasiBulan: deretPeriode(r12, bulan, terealisasi),
    anggaranPeriode: uang(anggaranPeriode),
    realisasi: ada ? uang(real) : null,
    rasio: ada ? rasio(real, anggaranPeriode) : null,
    kelompok,
  };
}

export function hitungBiayaLaba(m: MasukanBiayaLaba): HasilBiayaLaba {
  const ada = m.terealisasi.length > 0;
  const hpp = hitungBiaya(m.bulan, m.terealisasi, m.hpp.anggaran, m.hpp.realisasi);
  const opex = hitungBiaya(m.bulan, m.terealisasi, m.opex.anggaran, m.opex.realisasi);
  const bY = jumlahAtas(m.pendapatanAnggaran, m.bulan);
  const iY = jumlahAtas(m.invoice, m.terealisasi).sub(jumlahAtas(m.pajak, m.terealisasi)); // tanpa PPN (K-54)
  const hB = new Prisma.Decimal(hpp.anggaranPeriode);
  const oB = new Prisma.Decimal(opex.anggaranPeriode);
  const hR = new Prisma.Decimal(hpp.realisasi ?? 0);
  const oR = new Prisma.Decimal(opex.realisasi ?? 0);
  return {
    hpp,
    opex,
    labaKotor: { anggaran: uang(bY.sub(hB)), realisasi: ada ? uang(iY.sub(hR)) : null },
    labaOperasional: {
      anggaran: uang(bY.sub(hB).sub(oB)),
      realisasi: ada ? uang(iY.sub(hR).sub(oR)) : null,
    },
    rasioHppTerhadapPendapatan: ada ? rasio(hR, iY) : null,
    rasioOpexTerhadapPendapatan: ada ? rasio(oR, iY) : null,
  };
}

// ── US-55 — Kas dan CAPEX (FR-50) ───────────────────────────────────────────────

export interface MasukanKasCapex {
  bulan: readonly number[];
  terealisasi: readonly number[];
  /** Saldo kas akhir bulan proyeksi (anggaran kas), 12 bulan. */
  proyeksi: readonly D[];
  /** Saldo bank akhir bulan dari Jurnal; `null` = belum tersedia (gerbang kas tertutup/tanpa data). */
  saldoBank: readonly (D | null)[];
  capexAnggaran: readonly D[];
  /** Perolehan aset per bulan (RUL-19 basis akrual), 12 bulan. */
  capexRealisasi: readonly D[];
}

export interface HasilKasCapex {
  /** Per bulan periode. */
  proyeksiBulan: string[];
  realisasiBulan: (string | null)[];
  /** Bulan acuan indikator saldo: bulan terakhir dengan saldo bank dalam periode, selain itu akhir periode. */
  saldo: {
    bulan: number;
    proyeksi: string;
    realisasi: string | null;
    /** realisasi − proyeksi. */
    selisih: string | null;
  };
  capex: { anggaran: string; realisasi: string | null; rasio: number | null };
}

export function hitungKasCapex(m: MasukanKasCapex): HasilKasCapex {
  const akhirPeriode = Math.max(...m.bulan);
  const bulanBank = m.bulan.filter((b) => m.saldoBank[b - 1] != null);
  const acuan = bulanBank.length ? Math.max(...bulanBank) : akhirPeriode;
  const proyeksiAcuan = m.proyeksi[acuan - 1] ?? NOL;
  const realAcuan = m.saldoBank[acuan - 1] ?? null;
  const ada = m.terealisasi.length > 0;
  const capexA = jumlahAtas(m.capexAnggaran, m.bulan);
  const capexR = jumlahAtas(m.capexRealisasi, m.terealisasi);
  return {
    proyeksiBulan: m.bulan.map((b) => uang(m.proyeksi[b - 1] ?? NOL)),
    realisasiBulan: m.bulan.map((b) => {
      const v = m.saldoBank[b - 1];
      return v == null ? null : uang(v);
    }),
    saldo: {
      bulan: acuan,
      proyeksi: uang(proyeksiAcuan),
      realisasi: realAcuan ? uang(realAcuan) : null,
      selisih: realAcuan ? uang(realAcuan.sub(proyeksiAcuan)) : null,
    },
    capex: {
      anggaran: uang(capexA),
      realisasi: ada ? uang(capexR) : null,
      rasio: ada ? rasio(capexR, capexA) : null,
    },
  };
}
