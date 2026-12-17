/**
 * US-58 — perhitungan laporan Pendapatan: Invoice vs Kas (FR-39, FR-55, BR-17, BR-30, K-35).
 * Fungsi murni atas `Prisma.Decimal` (SRS-T01). Nilai `null` pada deret = "—" (realisasi belum
 * tersedia menurut gerbang RUL-25 / RUL-26), bukan nol.
 */
import { Prisma } from '@prisma/client';
import { KATEGORI_PENDAPATAN, type KategoriPendapatan } from '@hibudget/shared';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export type KunciKategori = KategoriPendapatan | 'tak_terpetakan';

export interface MasukanKategori {
  /** Anggaran akrual per bulan (12). */
  anggaran: D[];
  /** Invoice terbit per bulan (12), termasuk PPN (K-53). */
  invoice: D[];
  /** Porsi PPN dalam invoice per bulan (12); serapan memakai invoice − PPN (K-54). */
  pajak: D[];
  /** Kas atas invoice kategori ini per bulan (12). */
  kas: D[];
}

export interface DeretNilai {
  /** 12 bulan; `null` bila bulan itu belum terealisasi. */
  bulan: (string | null)[];
  /** Σ bulan pada rentang `dari..sampai`; `null` bila tidak satu pun bulan rentang terealisasi. */
  total: string | null;
}

export interface BlokKategori {
  kode: KunciKategori;
  anggaran: DeretNilai;
  /** Penjualan menurut invoice, termasuk PPN. */
  invoice: DeretNilai;
  /** Porsi PPN dalam penjualan invoice. */
  pajak: DeretNilai;
  /** Penjualan tanpa PPN = invoice − PPN; dasar serapan (K-54). */
  tanpaPpn: DeretNilai;
  kas: DeretNilai;
  /** RUL-21 per kategori: kumulatif (invoice − kas) dalam rentang. */
  piutang: DeretNilai;
  /** Penjualan tanpa PPN ÷ target rentang; `null` bila target nol atau realisasi kosong (RUL-22, K-54).
   *  `rasioKas` memakai kas × (porsi tanpa PPN invoice kategori yang sama). */
  rasioInvoice: number | null;
  rasioKas: number | null;
}

export interface Ketersediaan {
  /** Indeks 0 = Januari. */
  invoice: boolean[];
  kas: boolean[];
}

const rentang = (dari: number, sampai: number) =>
  Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i);

export function jumlahRentang(nilai: D[], dari: number, sampai: number): D {
  return rentang(dari, sampai).reduce((s, b) => s.add(nilai[b - 1] ?? NOL), NOL);
}

function deret(nilai: D[], ada: boolean[], dari: number, sampai: number): DeretNilai {
  const bulan = nilai.map((v, i) => (ada[i] ? v.toFixed(2) : null));
  const ms = rentang(dari, sampai).filter((b) => ada[b - 1]);
  return {
    bulan,
    total: ms.length ? ms.reduce((s, b) => s.add(nilai[b - 1] ?? NOL), NOL).toFixed(2) : null,
  };
}

const rasio = (a: D | null, b: D): number | null =>
  a === null || b.isZero() ? null : a.div(b).toNumber();

/** Kas dikonversi ke basis tanpa PPN memakai porsi DPP invoice (kas tak memuat rincian pajak). */
export function kasTanpaPpn(
  kas: string | null,
  invoice: string | null,
  tanpaPpn: string | null,
): D | null {
  if (kas === null) return null;
  if (invoice === null || tanpaPpn === null) return null;
  const inv = new Prisma.Decimal(invoice);
  if (inv.isZero()) return new Prisma.Decimal(kas);
  return new Prisma.Decimal(kas).mul(new Prisma.Decimal(tanpaPpn)).div(inv);
}

/** Bulan (1–12) yang punya invoice tetapi Σ PPN-nya nol: PPN belum terisi atau memang tanpa PPN. */
export function bulanPpnBelumTerisi(invoice: D[], pajak: D[]): number[] {
  return invoice.flatMap((v, i) => (!v.isZero() && (pajak[i] ?? NOL).isZero() ? [i + 1] : []));
}

export function blokKategori(
  kode: KunciKategori,
  m: MasukanKategori,
  ada: Ketersediaan,
  dari: number,
  sampai: number,
): BlokKategori {
  const piutang: D[] = [];
  let p = NOL;
  for (let i = 0; i < 12; i++) {
    if (i + 1 >= dari && i + 1 <= sampai) p = p.add(m.invoice[i]!).sub(m.kas[i]!);
    piutang.push(p);
  }
  const adaPiutang = ada.invoice.map((v, i) => v && ada.kas[i]!);
  const anggaranAda = Array.from({ length: 12 }, () => true);
  const tanpaPpn = m.invoice.map((v, i) => v.sub(m.pajak[i] ?? NOL));
  const d = {
    anggaran: deret(m.anggaran, anggaranAda, dari, sampai),
    invoice: deret(m.invoice, ada.invoice, dari, sampai),
    pajak: deret(m.pajak, ada.invoice, dari, sampai),
    tanpaPpn: deret(tanpaPpn, ada.invoice, dari, sampai),
    kas: deret(m.kas, ada.kas, dari, sampai),
    piutang: deret(piutang, adaPiutang, dari, sampai),
  };
  // Piutang akhir periode = nilai bulan terakhir yang tersedia dalam rentang.
  const akhir = rentang(dari, sampai)
    .filter((b) => adaPiutang[b - 1])
    .at(-1);
  d.piutang.total = akhir ? piutang[akhir - 1]!.toFixed(2) : null;
  const ang = jumlahRentang(m.anggaran, dari, sampai);
  return {
    kode,
    ...d,
    rasioInvoice: rasio(
      d.tanpaPpn.total === null ? null : new Prisma.Decimal(d.tanpaPpn.total),
      ang,
    ),
    rasioKas: rasio(kasTanpaPpn(d.kas.total, d.invoice.total, d.tanpaPpn.total), ang),
  };
}

export const URUTAN_KATEGORI: readonly KategoriPendapatan[] = KATEGORI_PENDAPATAN;

/** Σ elemen-demi-elemen beberapa deret 12 bulan. */
export function jumlahDeret(daftar: D[][]): D[] {
  return Array.from({ length: 12 }, (_, i) => daftar.reduce((s, d) => s.add(d[i] ?? NOL), NOL));
}

export { deret as deretNilai };
