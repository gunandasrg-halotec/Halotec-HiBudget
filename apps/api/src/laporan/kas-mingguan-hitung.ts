/**
 * Laporan Kas Mingguan (US-59, FR-40, FR-56, FR-23b, API-30) — penyusunan baris proyeksi,
 * realisasi, dan selisih. Fungsi murni atas `Prisma.Decimal` (SRS-T01), dipakai layar dan
 * ekspor (US-60) agar angka berkas sama dengan layar.
 *
 * Yang dapat diturunkan dari salinan realisasi (ENT-29/30) per minggu:
 *  - total penerimaan: `real_payment` menurut tanggal bayar → minggu RUL-13;
 *  - saldo awal bulan = saldo bank akhir bulan sebelumnya; saldo akhir bulan = saldo bank akhir bulan;
 *  - total pengeluaran bulan = saldo awal + penerimaan − saldo akhir (kas bersih keluar).
 *  - pengeluaran per minggu (K-41, RUL-32): `real_cash_out`, mutasi kredit akun kas/bank menurut
 *    tanggal transaksi tanpa pemindahan antarrekening; tanpa data, total bulan jatuh kembali ke
 *    turunan di atas dan minggu tetap "—".
 * Realisasi per baris anggaran tidak tersedia (lawan akun tiap pembayaran menunggu MCP Jurnal)
 * sehingga ditampilkan "—", bukan 0.
 */
import { Prisma } from '@prisma/client';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export type ArahKas = 'penerimaan' | 'pengeluaran' | 'saldo';
export type WarnaSelisihKas = 'merah' | 'hijau' | null;

/** Satu sel: proyeksi, realisasi, selisih (realisasi − proyeksi); realisasi null = "—". */
export interface SelKas {
  proyeksi: string;
  realisasi: string | null;
  selisih: string | null;
  warna: WarnaSelisihKas;
}

export type JenisBarisLaporan =
  'saldo_awal' | 'bagian' | 'baris' | 'total' | 'kas_tersedia' | 'saldo_akhir';

export interface BarisLaporanKas {
  jenis: JenisBarisLaporan;
  arah: ArahKas;
  label: string;
  sumber: 'anggaran' | 'jurnal' | 'manual' | null;
  keterangan: string | null;
  akun: string | null;
  diLuarAnggaran: boolean;
  /** Empat minggu; kosong untuk baris `bagian`. */
  minggu: SelKas[];
  bulan: SelKas | null;
}

export interface BarisProyeksi {
  jenis: 'penerimaan' | 'pengeluaran';
  sumber: 'anggaran' | 'jurnal' | 'manual';
  label: string;
  keterangan: string | null;
  akun: string | null;
  diLuarAnggaran: boolean;
  minggu: D[];
}

export interface MasukanProyeksi {
  saldoAwalBulan: D;
  penerimaan: BarisProyeksi[];
  pengeluaran: BarisProyeksi[];
}

export interface MasukanRealisasi {
  /** Σ `real_payment` per minggu (RUL-13). */
  penerimaanMinggu: D[];
  /**
   * Σ `real_cash_out` per minggu (RUL-32, K-41): mutasi kredit kas/bank tanpa pemindahan
   * antarrekening; null bila bulan itu belum punya data (jalur MCP belum terbit).
   */
  pengeluaranMinggu?: D[] | null;
  /** Saldo bank akhir bulan sebelumnya; null bila tidak ada salinan. */
  saldoAwal: D | null;
  /** Saldo bank akhir bulan ini; null bila tidak ada salinan. */
  saldoAkhir: D | null;
}

const jml = (a: readonly D[]): D => a.reduce((s, v) => s.add(v), NOL);

/** Warna menurut arah (FR-56): penerimaan/saldo di bawah proyeksi merah; pengeluaran di atas merah. */
export function warnaSelisih(selisih: D | null, arah: ArahKas): WarnaSelisihKas {
  if (selisih === null || selisih.isZero()) return null;
  const buruk = arah === 'pengeluaran' ? selisih.gt(0) : selisih.lt(0);
  return buruk ? 'merah' : 'hijau';
}

export function sel(proyeksi: D, realisasi: D | null, arah: ArahKas): SelKas {
  const selisih = realisasi === null ? null : realisasi.sub(proyeksi);
  return {
    proyeksi: proyeksi.toFixed(2),
    realisasi: realisasi === null ? null : realisasi.toFixed(2),
    selisih: selisih === null ? null : selisih.toFixed(2),
    warna: warnaSelisih(selisih, arah),
  };
}

const tanpa = (v: D | null): (D | null)[] => [v, null, null, null];

export interface HasilLaporanKas {
  baris: BarisLaporanKas[];
  ringkasan: {
    label: string;
    arah: ArahKas;
    proyeksi: string;
    realisasi: string | null;
    selisih: string | null;
    warna: WarnaSelisihKas;
  }[];
  /** Saldo akhir per minggu (grafik). */
  grafik: { proyeksi: string[]; realisasi: (string | null)[] };
  /** Jumlah pengeluaran manual (di luar anggaran tahunan, FR-21). */
  pengeluaranDiLuarAnggaran: string;
}

export function susunLaporanKas(p: MasukanProyeksi, r: MasukanRealisasi | null): HasilLaporanKas {
  const trP = [0, 1, 2, 3].map((w) => jml(p.penerimaan.map((b) => b.minggu[w] ?? NOL)));
  const teP = [0, 1, 2, 3].map((w) => jml(p.pengeluaran.map((b) => b.minggu[w] ?? NOL)));
  const awalP: D[] = [];
  const akhirP: D[] = [];
  let s = p.saldoAwalBulan;
  for (let w = 0; w < 4; w++) {
    awalP.push(s);
    s = s.add(trP[w]!).sub(teP[w]!);
    akhirP.push(s);
  }
  const tersediaP = awalP.map((v, w) => v.add(trP[w]!));

  const trR: (D | null)[] = r ? r.penerimaanMinggu.slice(0, 4) : [null, null, null, null];
  const trRBulan = r ? jml(r.penerimaanMinggu) : null;
  const awalR = r?.saldoAwal ?? null;
  const akhirR = r?.saldoAkhir ?? null;
  const tersediaR = tanpa(awalR !== null && trR[0] ? awalR.add(trR[0]) : null);
  const tersediaRBulan = awalR !== null && trRBulan ? awalR.add(trRBulan) : null;
  const teR: (D | null)[] = r?.pengeluaranMinggu ? r.pengeluaranMinggu.slice(0, 4) : tanpa(null);
  const teRBulan = r?.pengeluaranMinggu
    ? jml(r.pengeluaranMinggu)
    : awalR !== null && akhirR !== null && trRBulan !== null
      ? awalR.add(trRBulan).sub(akhirR)
      : null;

  const bulanBaris = (arah: ArahKas, proy: D, real: D | null) => sel(proy, real, arah);
  const mingguBaris = (arah: ArahKas, proy: D[], real: (D | null)[]) =>
    proy.map((v, w) => sel(v, real[w] ?? null, arah));

  const baris: BarisLaporanKas[] = [];
  const tambah = (
    b: Partial<BarisLaporanKas> & Pick<BarisLaporanKas, 'jenis' | 'arah' | 'label'>,
  ) =>
    baris.push({
      sumber: null,
      keterangan: null,
      akun: null,
      diLuarAnggaran: false,
      minggu: [],
      bulan: null,
      ...b,
    });

  tambah({
    jenis: 'saldo_awal',
    arah: 'saldo',
    label: 'A. SALDO AWAL',
    minggu: mingguBaris('saldo', awalP, tanpa(awalR)),
    bulan: bulanBaris('saldo', awalP[0]!, awalR),
  });
  tambah({ jenis: 'bagian', arah: 'penerimaan', label: 'B. PENERIMAAN' });
  for (const b of p.penerimaan) {
    tambah({
      jenis: 'baris',
      arah: 'penerimaan',
      label: b.label,
      sumber: b.sumber,
      keterangan: b.keterangan,
      akun: b.akun,
      diLuarAnggaran: b.diLuarAnggaran,
      minggu: mingguBaris('penerimaan', b.minggu, [null, null, null, null]),
      bulan: bulanBaris('penerimaan', jml(b.minggu), null),
    });
  }
  tambah({
    jenis: 'total',
    arah: 'penerimaan',
    label: 'TOTAL PENERIMAAN',
    minggu: mingguBaris('penerimaan', trP, trR),
    bulan: bulanBaris('penerimaan', jml(trP), trRBulan),
  });
  tambah({
    jenis: 'kas_tersedia',
    arah: 'saldo',
    label: 'C. TOTAL KAS TERSEDIA (A + B)',
    minggu: mingguBaris('saldo', tersediaP, tersediaR),
    bulan: bulanBaris('saldo', awalP[0]!.add(jml(trP)), tersediaRBulan),
  });
  tambah({ jenis: 'bagian', arah: 'pengeluaran', label: 'D. PENGELUARAN' });
  for (const b of p.pengeluaran) {
    tambah({
      jenis: 'baris',
      arah: 'pengeluaran',
      label: b.label,
      sumber: b.sumber,
      keterangan: b.keterangan,
      akun: b.akun,
      diLuarAnggaran: b.diLuarAnggaran,
      minggu: mingguBaris('pengeluaran', b.minggu, [null, null, null, null]),
      bulan: bulanBaris('pengeluaran', jml(b.minggu), null),
    });
  }
  tambah({
    jenis: 'total',
    arah: 'pengeluaran',
    label: 'TOTAL PENGELUARAN',
    minggu: mingguBaris('pengeluaran', teP, teR),
    bulan: bulanBaris('pengeluaran', jml(teP), teRBulan),
  });
  tambah({
    jenis: 'saldo_akhir',
    arah: 'saldo',
    label: 'E. SALDO AKHIR',
    minggu: mingguBaris('saldo', akhirP, [null, null, null, akhirR]),
    bulan: bulanBaris('saldo', akhirP[3]!, akhirR),
  });

  const luar = jml(p.pengeluaran.filter((b) => b.sumber === 'manual').map((b) => jml(b.minggu)));
  const ringkas = (label: string, arah: ArahKas, proy: D, real: D | null) => ({
    label,
    arah,
    ...bulanBaris(arah, proy, real),
  });
  return {
    baris,
    ringkasan: [
      ringkas('Penerimaan', 'penerimaan', jml(trP), trRBulan),
      ringkas('Pengeluaran', 'pengeluaran', jml(teP), teRBulan),
      ringkas('Saldo akhir bulan', 'saldo', akhirP[3]!, akhirR),
      ringkas('Pengeluaran di luar anggaran tahunan', 'pengeluaran', luar, null),
    ],
    grafik: {
      proyeksi: akhirP.map((v) => v.toFixed(2)),
      realisasi: [null, null, null, akhirR === null ? null : akhirR.toFixed(2)],
    },
    pengeluaranDiLuarAnggaran: luar.toFixed(2),
  };
}
