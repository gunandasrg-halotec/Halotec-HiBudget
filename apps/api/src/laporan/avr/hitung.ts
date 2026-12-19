/**
 * Perhitungan layar Anggaran vs Realisasi (US-57, FR-38, FR-54) — fungsi murni atas
 * `Prisma.Decimal` agar dapat diuji satuan (SRS-T01):
 *
 * - anggaran dijumlah atas seluruh bulan rentang; realisasi hanya atas bulan yang
 *   terealisasi (RUL-26, RUL-25); bila tidak ada satu pun → `null` ("—", FR-53);
 * - varians biaya = anggaran − realisasi; varians pendapatan = realisasi − anggaran (RUL-23, BR-12);
 * - serapan biaya = realisasi ÷ anggaran, pembagi nol → `null` (RUL-22), warna K-23; penjualan
 *   tidak punya serapan per baris: hanya **serapan tahunan** = penjualan tanpa PPN year-to-date ÷
 *   Target Penjualan (US-88 B), sedangkan baris penjualan memakai varians terhadap rencana proyek;
 * - laba operasional = pendapatan − HPP − beban operasional (RUL-24, BR-16).
 */
import { Prisma } from '@prisma/client';
import { hitungSerapan, type WarnaSerapan } from '@hibudget/shared';
import { jumlahBulan, type AkunBulan } from '../data-laporan.service.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export interface BarisAvr {
  kode: string;
  nama: string;
  /** Rupiah penuh, string desimal. */
  anggaran: string;
  /** `null` = belum terealisasi pada rentang ini ("—"). */
  realisasi: string | null;
  varians: string | null;
  /** Rasio (0,72 = 72%); `null` bila tidak dapat dihitung. */
  serapan: number | null;
  warna: WarnaSerapan | null;
  peringatan: boolean;
}

export interface KelompokAvr extends BarisAvr {
  akun: BarisAvr[];
}

export interface SerapanPenjualan {
  /** Target Penjualan tahunan (tanpa PPN); `null` = belum diisi. */
  target: string | null;
  /** Penjualan tanpa PPN year-to-date (bulan terealisasi sampai akhir rentang). */
  realisasiYtd: string | null;
  rasio: number | null;
  warna: WarnaSerapan | null;
  peringatan: boolean;
}

export interface LaporanAvr {
  /** US-88 B — satu-satunya serapan penjualan: tahunan terhadap target. */
  serapanPenjualan: SerapanPenjualan;
  pendapatan: { akun: BarisAvr[]; total: BarisAvr };
  hpp: { kelompok: KelompokAvr[]; total: BarisAvr };
  opex: { kelompok: KelompokAvr[]; total: BarisAvr };
  labaOperasional: BarisAvr;
}

interface Nilai {
  anggaran: D;
  realisasi: D | null;
}

function baris(
  kode: string,
  nama: string,
  n: Nilai,
  pendapatan: boolean,
  tanpaSerapan = false,
): BarisAvr {
  const varians =
    n.realisasi === null
      ? null
      : pendapatan
        ? n.realisasi.sub(n.anggaran)
        : n.anggaran.sub(n.realisasi);
  const s = hitungSerapan(n.realisasi?.toNumber() ?? null, n.anggaran.toNumber());
  return {
    kode,
    nama,
    anggaran: n.anggaran.toFixed(2),
    realisasi: n.realisasi?.toFixed(2) ?? null,
    varians: varians?.toFixed(2) ?? null,
    serapan: tanpaSerapan ? null : s.rasio,
    warna: tanpaSerapan ? null : s.warna,
    peringatan: tanpaSerapan ? false : s.peringatan,
  };
}

function tambah(a: Nilai, b: Nilai): Nilai {
  return {
    anggaran: a.anggaran.add(b.anggaran),
    realisasi:
      a.realisasi === null && b.realisasi === null
        ? a.realisasi
        : (a.realisasi ?? NOL).add(b.realisasi ?? NOL),
  };
}

const kosong = (ada: boolean): Nilai => ({ anggaran: NOL, realisasi: ada ? NOL : null });

interface Gabungan {
  akun: AkunBulan;
  nilai: Nilai;
}

/** Menggabungkan akun anggaran dan realisasi (gabungan kode) lalu menjumlah rentang bulan. */
function gabung(
  anggaran: readonly AkunBulan[],
  realisasi: readonly AkunBulan[],
  jenis: readonly string[],
  bulan: readonly number[],
  terealisasi: readonly number[],
): Gabungan[] {
  const peta = new Map<string, { akun: AkunBulan; a: D; r: D }>();
  for (const x of anggaran.filter((x) => jenis.includes(x.type))) {
    peta.set(x.code, { akun: x, a: jumlahBulan(x.bulan, bulan), r: NOL });
  }
  for (const x of realisasi.filter((x) => jenis.includes(x.type))) {
    const e = peta.get(x.code) ?? { akun: x, a: NOL, r: NOL };
    e.r = jumlahBulan(x.bulan, terealisasi);
    peta.set(x.code, e);
  }
  const ada = terealisasi.length > 0;
  return [...peta.values()]
    .sort((p, q) => p.akun.code.localeCompare(q.akun.code))
    .map((e) => ({ akun: e.akun, nilai: { anggaran: e.a, realisasi: ada ? e.r : null } }));
}

export interface MasukanAvr {
  anggaran: readonly AkunBulan[];
  realisasi: readonly AkunBulan[];
  /** Bulan rentang (1..12, berurutan). */
  bulan: readonly number[];
  /** Bulan rentang yang realisasinya tersedia (gerbang RUL-25 + ada data). */
  terealisasi: readonly number[];
  /** US-88 B — Target Penjualan tahunan (tanpa PPN); `null` = belum diisi. */
  target: D | null;
  /** US-88 B — bulan terealisasi dari Januari sampai akhir rentang (year-to-date). */
  terealisasiYtd: readonly number[];
}

export function hitungAvr(m: MasukanAvr): LaporanAvr {
  const ada = m.terealisasi.length > 0;
  const g = (jenis: string[]) => gabung(m.anggaran, m.realisasi, jenis, m.bulan, m.terealisasi);

  const pend = g(['revenue']);
  const totalPend = pend.reduce((s, x) => tambah(s, x.nilai), kosong(ada));

  const kelompokkan = (isi: Gabungan[]) => {
    const peta = new Map<string, { kode: string; nama: string; isi: Gabungan[] }>();
    for (const x of isi) {
      const k = x.akun.kelompok ?? x.akun.induk;
      const e = peta.get(k.code) ?? { kode: k.code, nama: k.name, isi: [] };
      e.isi.push(x);
      peta.set(k.code, e);
    }
    const kelompok = [...peta.values()]
      .sort((p, q) => p.kode.localeCompare(q.kode))
      .map((e): KelompokAvr => {
        const n = e.isi.reduce((s, x) => tambah(s, x.nilai), kosong(ada));
        return {
          ...baris(e.kode, e.nama, n, false),
          akun: e.isi.map((x) => baris(x.akun.code, x.akun.name, x.nilai, false)),
        };
      });
    const total = isi.reduce((s, x) => tambah(s, x.nilai), kosong(ada));
    return { kelompok, total };
  };

  const hpp = kelompokkan(g(['cogs']));
  const opex = kelompokkan(g(['opex']));

  const laba: Nilai = {
    anggaran: totalPend.anggaran.sub(hpp.total.anggaran).sub(opex.total.anggaran),
    realisasi: ada
      ? (totalPend.realisasi ?? NOL)
          .sub(hpp.total.realisasi ?? NOL)
          .sub(opex.total.realisasi ?? NOL)
      : null,
  };

  const ytd = m.terealisasiYtd.length
    ? pend.reduce(
        (s, x) =>
          s.add(
            jumlahBulan(
              m.realisasi.find((r) => r.code === x.akun.code)?.bulan ?? [],
              m.terealisasiYtd,
            ),
          ),
        NOL,
      )
    : null;
  const sp = hitungSerapan(ytd?.toNumber() ?? null, m.target?.toNumber() ?? null);

  return {
    serapanPenjualan: {
      target: m.target?.toFixed(2) ?? null,
      realisasiYtd: ytd?.toFixed(2) ?? null,
      rasio: sp.rasio,
      warna: sp.warna,
      peringatan: sp.peringatan,
    },
    pendapatan: {
      akun: pend.map((x) => baris(x.akun.code, x.akun.name, x.nilai, true, true)),
      total: baris('', 'TOTAL PENJUALAN (tanpa PPN)', totalPend, true, true),
    },
    hpp: { kelompok: hpp.kelompok, total: baris('', 'TOTAL HPP', hpp.total, false) },
    opex: {
      kelompok: opex.kelompok,
      total: baris('', 'TOTAL BEBAN OPERASIONAL', opex.total, false),
    },
    labaOperasional: baris('', 'LABA (RUGI) OPERASIONAL', laba, true),
  };
}
