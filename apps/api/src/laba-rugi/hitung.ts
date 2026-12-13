/**
 * Perhitungan laba rugi anggaran tahunan (US-23, FR-07, FR-14b) — RUL-01…RUL-03 SRS v1.0:
 *
 * - RUL-01 total pendapatan = Σ baris akun `revenue` atas seluruh kategori (BR-11).
 * - RUL-02 laba kotor = pendapatan − HPP; laba operasional = laba kotor − beban operasional;
 *   laba sebelum pajak = laba operasional + pendapatan lain − beban lain (BR-15).
 * - RUL-03 CAPEX tidak masuk laba rugi; dikembalikan terpisah sebagai baris memo.
 *
 * Fungsi murni atas `Prisma.Decimal` agar dapat diuji satuan (SRS-T01).
 */
import { Prisma } from '@prisma/client';
import type { JenisAkun } from '@hibudget/shared';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export const nolBulan = (): D[] => Array.from({ length: 12 }, () => NOL);
const tambah = (a: D[], b: D[]): D[] => a.map((v, i) => v.add(b[i] ?? NOL));
const kurang = (a: D[], b: D[]): D[] => a.map((v, i) => v.sub(b[i] ?? NOL));

export interface Deret {
  bulan: string[];
  total: string;
}

export interface AkunLabaRugi extends Deret {
  code: string;
  name: string;
}

export interface KelompokLabaRugi extends Deret {
  code: string;
  name: string;
  akun: AkunLabaRugi[];
}

export interface IsiLabaRugi {
  pendapatan: { akun: AkunLabaRugi[]; total: Deret };
  hpp: { kelompok: KelompokLabaRugi[]; total: Deret };
  opex: { kelompok: KelompokLabaRugi[]; total: Deret };
  lain: { kelompok: KelompokLabaRugi[]; pendapatanLain: Deret; bebanLain: Deret };
  labaKotor: Deret;
  labaOperasional: Deret;
  labaSebelumPajak: Deret;
  /** RUL-03 — memo di luar laba rugi. */
  capex: Deret;
}

/** Satu akun dengan nilai per bulan yang sudah dijumlah atas kategori. */
export interface MasukanAkun {
  code: string;
  name: string;
  type: JenisAkun;
  induk: { code: string; name: string };
  bulan: D[];
}

export function deret(bulan: D[]): Deret {
  return {
    bulan: bulan.map((v) => v.toFixed(2)),
    total: bulan.reduce((s, v) => s.add(v), NOL).toFixed(2),
  };
}

function jumlah(akun: MasukanAkun[]): D[] {
  return akun.reduce((s, a) => tambah(s, a.bulan), nolBulan());
}

function kelompokkan(akun: MasukanAkun[], indukTetap: { code: string; name: string }[] = []) {
  const peta = new Map<string, { code: string; name: string; akun: MasukanAkun[] }>();
  for (const i of indukTetap) peta.set(i.code, { ...i, akun: [] });
  for (const a of akun) {
    const g = peta.get(a.induk.code) ?? { ...a.induk, akun: [] };
    g.akun.push(a);
    peta.set(a.induk.code, g);
  }
  return [...peta.values()]
    .sort((x, y) => x.code.localeCompare(y.code))
    .map((g): KelompokLabaRugi => ({
      code: g.code,
      name: g.name,
      ...deret(jumlah(g.akun)),
      akun: [...g.akun]
        .sort((x, y) => x.code.localeCompare(y.code))
        .map((a) => ({ code: a.code, name: a.name, ...deret(a.bulan) })),
    }));
}

export function hitungLabaRugi(
  akun: MasukanAkun[],
  capex: D[],
  indukLain: { code: string; name: string }[] = [],
): IsiLabaRugi {
  const per = (t: JenisAkun) => akun.filter((a) => a.type === t);
  const pendapatan = per('revenue');
  const hpp = per('cogs');
  const opex = per('opex');
  const lainMasuk = per('other_income');
  const lainKeluar = per('other_expense');

  const tPendapatan = jumlah(pendapatan); // RUL-01
  const tHpp = jumlah(hpp);
  const tOpex = jumlah(opex);
  const tLainMasuk = jumlah(lainMasuk);
  const tLainKeluar = jumlah(lainKeluar);
  const labaKotor = kurang(tPendapatan, tHpp); // RUL-02
  const labaOperasional = kurang(labaKotor, tOpex);
  const labaSebelumPajak = kurang(tambah(labaOperasional, tLainMasuk), tLainKeluar);

  return {
    pendapatan: {
      akun: [...pendapatan]
        .sort((x, y) => x.code.localeCompare(y.code))
        .map((a) => ({ code: a.code, name: a.name, ...deret(a.bulan) })),
      total: deret(tPendapatan),
    },
    hpp: { kelompok: kelompokkan(hpp), total: deret(tHpp) },
    opex: { kelompok: kelompokkan(opex), total: deret(tOpex) },
    lain: {
      kelompok: kelompokkan([...lainMasuk, ...lainKeluar], indukLain),
      pendapatanLain: deret(tLainMasuk),
      bebanLain: deret(tLainKeluar),
    },
    labaKotor: deret(labaKotor),
    labaOperasional: deret(labaOperasional),
    labaSebelumPajak: deret(labaSebelumPajak),
    capex: deret(capex), // RUL-03
  };
}
