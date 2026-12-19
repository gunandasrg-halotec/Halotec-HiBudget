/**
 * API-27 `GET /dashboard?year=&period=` — seluruh angka Dasbor dalam satu panggilan
 * (US-53…US-55, FR-46…FR-57). Anggaran memakai dokumen yang dipakai; realisasi hanya bulan
 * yang lolos gerbang RUL-25 dan punya data (RUL-26, FR-53). Tidak ada angka realisasi yang
 * digambar bila belum ada: nilainya `null`.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  bagiPeriode,
  definisiPeriode,
  type DefinisiPeriode,
  type GerbangRealisasi,
  type KodePeriode,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { muatPencapaian, type Pencapaian } from '../proyek/pencapaian.js';
import { KasTahunanService } from '../kas-tahunan/kas-tahunan.service.js';
import { rantaiSaldo } from '../anggaran-kas/baris-kas.js';
import { DataLaporanService, nolBulanLaporan } from './data-laporan.service.js';
import {
  hitungBiayaLaba,
  hitungKasCapex,
  hitungKategori,
  hitungPendapatan,
  type HasilKasCapex,
  type AkunBiaya,
  type HasilBiayaLaba,
  type HasilPendapatan,
  type KategoriDasbor,
} from './dasbor-hitung.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export const URUTAN_KATEGORI = ['carry_over', 'contracted', 'committed', 'leads'] as const;

export interface InfoPeriode extends DefinisiPeriode {
  bulan: number[];
  terealisasi: number[];
  /** `penuh`: semua bulan terealisasi; `sebagian`; `kosong` (FR-57). */
  status: 'penuh' | 'sebagian' | 'kosong';
}

export interface PendapatanDasbor extends HasilPendapatan {
  kategori: KategoriDasbor[];
  /** Kas dari pembayaran invoice tahun lalu tidak masuk rencana penjualan tahun ini (K-35). */
  kategoriTakTerpetakan: { invoice: string; kas: string } | null;
}

export interface Dasbor {
  tahun: number;
  periode: InfoPeriode;
  dokumen: { status: string };
  /** Gerbang akrual RUL-25; `sebab` menjelaskan "—" (FR-53). */
  realisasi: { tersedia: boolean; sebab: string | null; bulanTerakhir: number | null };
  pendapatan: PendapatanDasbor;
  /** US-88 A — pencapaian nilai proyek bertingkat terhadap Target Penjualan (tidak tergantung periode). */
  pencapaian: Pencapaian;
  biaya: HasilBiayaLaba;
  kas: HasilKasCapex;
  /** Status dokumen tidak terpengaruh filter periode (FR-51). Kas: indeks 0 = Januari, `null` = belum dibuat. */
  statusDokumen: { tahunan: string; kas: (string | null)[] };
}

@Injectable()
export class DasborService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly data: DataLaporanService,
    private readonly kasTahunan: KasTahunanService,
  ) {}

  async baca(year: number, kode: KodePeriode): Promise<Dasbor> {
    const data = await this.data.muat(year);
    const gerbang = data.gerbang;

    // Invoice tahun ini (RUL-20) dan kategori proyeknya.
    const dari = new Date(Date.UTC(year, 0, 1));
    const sampai = new Date(Date.UTC(year + 1, 0, 1));
    const [invoiceBaris, proyekTahun, baris, piutangAwal, omzet] = await Promise.all([
      gerbang.akrual.terbuka
        ? this.prisma.realisasiInvoice.findMany({
            where: { issueDate: { gte: dari, lt: sampai } },
            select: {
              number: true,
              issueDate: true,
              amount: true,
              taxAmount: true,
              projectId: true,
            },
          })
        : Promise.resolve([]),
      this.prisma.proyekTahun.findMany({
        where: { tahun: { year } },
        select: { projectId: true, category: true },
      }),
      this.prisma.barisAnggaranTahunan.findMany({
        where: { annualBudgetId: data.dokumen.id, akun: { type: 'revenue' } },
        select: { category: true, month: true, amount: true },
      }),
      this.piutangAwalTahun(year),
      this.data.omzet(year, gerbang),
    ]);
    const kategoriProyek = new Map(proyekTahun.map((p) => [p.projectId, p.category]));

    // Pendapatan = Σ invoice menurut bulan terbit (RUL-20); total dan per kategori.
    const invoice = nolBulanLaporan();
    const pajak = nolBulanLaporan();
    const invoiceKat = new Map<string, D[]>();
    const nomorKategori = new Map<string, string>();
    const invoiceTakTerpetakan = nolBulanLaporan();
    for (const i of invoiceBaris) {
      const b = i.issueDate.getUTCMonth();
      invoice[b] = invoice[b]!.add(i.amount);
      pajak[b] = pajak[b]!.add(i.taxAmount);
      const kat = i.projectId ? kategoriProyek.get(i.projectId) : undefined;
      if (kat) {
        const arr = invoiceKat.get(kat) ?? nolBulanLaporan();
        arr[b] = arr[b]!.add(i.amount);
        invoiceKat.set(kat, arr);
        nomorKategori.set(i.number, kat);
      } else {
        invoiceTakTerpetakan[b] = invoiceTakTerpetakan[b]!.add(i.amount);
      }
    }

    // Kas tahun ini per kategori: pembayaran invoice tahun ini yang kategorinya diketahui.
    const kasKat = new Map<string, D[]>();
    const kasTakTerpetakan = nolBulanLaporan();
    if (omzet) {
      const bayar = await this.prisma.realisasiPenerimaan.findMany({
        where: {
          paidDate: { gte: dari, lt: sampai },
          invoiceNumber: { in: [...nomorKategori.keys()] },
        },
        select: { paidDate: true, invoiceNumber: true, amount: true },
      });
      for (const p of bayar) {
        const b = p.paidDate.getUTCMonth();
        if (!gerbang.bulan[b]?.kas.terbuka) continue;
        const kat = nomorKategori.get(p.invoiceNumber)!;
        const arr = kasKat.get(kat) ?? nolBulanLaporan();
        arr[b] = arr[b]!.add(p.amount);
        kasKat.set(kat, arr);
      }
      const totalKategori = nolBulanLaporan();
      for (const arr of kasKat.values())
        arr.forEach((v, i) => (totalKategori[i] = totalKategori[i]!.add(v)));
      omzet.tahunIni.forEach((v, i) => {
        kasTakTerpetakan[i] = v.sub(totalKategori[i]!);
      });
    }

    // Bulan terealisasi: gerbang akrual terbuka dan ada data akun atau invoice (RUL-26).
    const adaInvoice = new Set(invoiceBaris.map((i) => i.issueDate.getUTCMonth() + 1));
    const tersedia = (b: number) =>
      gerbang.akrual.terbuka && (data.bulanTerealisasi[b - 1] || adaInvoice.has(b));
    const bagian = bagiPeriode(kode, tersedia);
    const def = definisiPeriode(kode);
    const sampaiAkhir = Array.from({ length: def.sampai }, (_, i) => i + 1).filter(tersedia);

    const anggaran = nolBulanLaporan();
    const anggaranKat = new Map<string, D[]>();
    for (const r of baris) {
      anggaran[r.month - 1] = anggaran[r.month - 1]!.add(r.amount);
      if (r.category) {
        const arr = anggaranKat.get(r.category) ?? nolBulanLaporan();
        arr[r.month - 1] = arr[r.month - 1]!.add(r.amount);
        anggaranKat.set(r.category, arr);
      }
    }
    const nol = nolBulanLaporan();

    const pendapatan = hitungPendapatan({
      bulan: bagian.bulan,
      terealisasi: bagian.terealisasi,
      terealisasiSampaiAkhir: sampaiAkhir,
      anggaran,
      invoice,
      pajak,
      kasIni: omzet?.tahunIni ?? nol,
      kasLalu: omzet?.tahunLalu ?? nol,
      piutangAwal,
      target: data.target,
    });
    const kategori = URUTAN_KATEGORI.map((k) =>
      hitungKategori(
        k,
        bagian.bulan,
        bagian.terealisasi,
        anggaranKat.get(k) ?? nol,
        invoiceKat.get(k) ?? nol,
        kasKat.get(k) ?? nol,
      ),
    );
    const biayaAkun = (daftar: typeof data.anggaran, jenis: 'cogs' | 'opex'): AkunBiaya[] =>
      daftar
        .filter((a) => a.type === jenis)
        .map((a) => ({
          kelompok: a.kelompok ?? { code: a.induk.code, name: a.induk.name },
          bulan: a.bulan,
        }));
    const biaya = hitungBiayaLaba({
      bulan: bagian.bulan,
      terealisasi: bagian.terealisasi,
      pendapatanAnggaran: anggaran,
      invoice,
      pajak,
      hpp: {
        anggaran: biayaAkun(data.anggaran, 'cogs'),
        realisasi: biayaAkun(data.realisasi, 'cogs'),
      },
      opex: {
        anggaran: biayaAkun(data.anggaran, 'opex'),
        realisasi: biayaAkun(data.realisasi, 'opex'),
      },
    });
    const kas = await this.kasDanCapex(year, data.dokumen.id, bagian, gerbang);
    const adaTakTerpetakan =
      bagian.terealisasi.length > 0 &&
      [...invoiceTakTerpetakan, ...kasTakTerpetakan].some((v) => !v.isZero());

    return {
      tahun: year,
      periode: {
        ...def,
        bulan: bagian.bulan,
        terealisasi: bagian.terealisasi,
        status: bagian.status,
      },
      dokumen: { status: data.dokumen.status },
      realisasi: ringkasRealisasi(gerbang, bagian.terealisasi.length > 0, data.bulanTerealisasi),
      biaya,
      kas: kas.hasil,
      statusDokumen: { tahunan: data.dokumen.status, kas: kas.statusKas },
      pencapaian: await muatPencapaian(this.prisma, data.fiscalYearId, data.target),
      pendapatan: {
        ...pendapatan,
        kategori,
        kategoriTakTerpetakan: adaTakTerpetakan
          ? {
              invoice: jumlah(invoiceTakTerpetakan, bagian.terealisasi).toFixed(2),
              kas: jumlah(kasTakTerpetakan, bagian.terealisasi).toFixed(2),
            }
          : null,
      },
    };
  }

  /** FR-50, FR-51 — saldo kas proyeksi vs realisasi, CAPEX, dan status dokumen kas. */
  private async kasDanCapex(
    year: number,
    dokumenId: string,
    bagian: { bulan: number[]; terealisasi: number[] },
    gerbang: GerbangRealisasi,
  ): Promise<{ hasil: HasilKasCapex; statusKas: (string | null)[] }> {
    const tahun = await this.prisma.tahunAnggaran.findUniqueOrThrow({
      where: { year },
      select: { id: true, openingCash: true },
    });
    const dok = await this.prisma.anggaranKasBulanan.findMany({
      where: { fiscalYearId: tahun.id },
      select: { month: true, status: true },
    });
    const statusKas: (string | null)[] = Array.from(
      { length: 12 },
      (_, i) => dok.find((x) => x.month === i + 1)?.status ?? null,
    );

    // Proyeksi saldo akhir bulan: dokumen kas bulan itu bila ada (RUL-15/16), selain itu kas tahunan (K-18).
    let kasTahunan: string[] = [];
    try {
      kasTahunan = (await this.kasTahunan.baca(year, { peran: [], super: false })).saldoAkhir;
    } catch (e) {
      if (!(e instanceof NotFoundException)) throw e;
    }
    const tahunanBulan = (b: number) => new Prisma.Decimal(kasTahunan[b - 1] ?? 0);
    const rantai = await rantaiSaldo(
      this.prisma,
      tahun.id,
      tahun.openingCash,
      async (b) => tahunanBulan(b),
      12,
    );
    const proyeksi = Array.from({ length: 12 }, (_, i) =>
      statusKas[i] !== null ? (rantai.akhir[i] ?? NOL) : tahunanBulan(i + 1),
    );

    // Saldo bank realisasi: per rekening saldo terakhir dalam bulan; hanya bulan berpintu kas (BR-22).
    const saldo = await this.prisma.realisasiSaldoBank.findMany({
      where: {
        asOfDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) },
      },
      select: { accountId: true, asOfDate: true, balance: true },
      orderBy: { asOfDate: 'asc' },
    });
    const perBulan = Array.from({ length: 12 }, () => new Map<string, D>());
    for (const s of saldo) perBulan[s.asOfDate.getUTCMonth()]!.set(s.accountId, s.balance);
    const saldoBank = perBulan.map((peta, i) =>
      gerbang.bulan[i]?.kas.terbuka && peta.size > 0
        ? [...peta.values()].reduce((x, y) => x.add(y), NOL)
        : null,
    );

    const [capexA, capexR] = await Promise.all([
      this.prisma.barisCapex.findMany({
        where: { annualBudgetId: dokumenId },
        select: { month: true, amount: true },
      }),
      gerbang.akrual.terbuka
        ? this.prisma.realisasiCapex.findMany({
            where: {
              acquiredAt: {
                gte: new Date(Date.UTC(year, 0, 1)),
                lt: new Date(Date.UTC(year + 1, 0, 1)),
              },
            },
            select: { acquiredAt: true, amount: true },
          })
        : Promise.resolve([]),
    ]);
    const capexAnggaran = nolBulanLaporan();
    for (const c of capexA) capexAnggaran[c.month - 1] = capexAnggaran[c.month - 1]!.add(c.amount);
    const capexRealisasi = nolBulanLaporan();
    for (const c of capexR) {
      const b = c.acquiredAt.getUTCMonth();
      capexRealisasi[b] = capexRealisasi[b]!.add(c.amount);
    }

    return {
      hasil: hitungKasCapex({
        bulan: bagian.bulan,
        terealisasi: bagian.terealisasi,
        proyeksi,
        saldoBank,
        capexAnggaran,
        capexRealisasi,
      }),
      statusKas,
    };
  }

  /** Σ `ar_open.outstanding` pada potret terbaru sebelum 1 Januari `year` (RUL-21); 0 bila tidak ada. */
  private async piutangAwalTahun(year: number): Promise<D> {
    const sebelum = new Date(Date.UTC(year, 0, 1));
    const terbaru = await this.prisma.piutangTerbuka.findFirst({
      where: { snapshotDate: { lt: sebelum } },
      orderBy: [{ snapshotDate: 'desc' }, { sinkron: { startedAt: 'desc' } }],
      select: { snapshotDate: true, syncRunId: true },
    });
    if (!terbaru) return NOL;
    const jml = await this.prisma.piutangTerbuka.aggregate({
      where: { snapshotDate: terbaru.snapshotDate, syncRunId: terbaru.syncRunId },
      _sum: { outstanding: true },
    });
    return jml._sum.outstanding ?? NOL;
  }
}

function jumlah(nilai: readonly D[], bulan: readonly number[]): D {
  return bulan.reduce((s, b) => s.add(nilai[b - 1] ?? NOL), NOL);
}

function ringkasRealisasi(
  gerbang: GerbangRealisasi,
  periodeAda: boolean,
  bulanTerealisasi: readonly boolean[],
): Dasbor['realisasi'] {
  const terakhir = bulanTerealisasi.lastIndexOf(true);
  return {
    tersedia: periodeAda,
    sebab: gerbang.akrual.terbuka ? null : gerbang.akrual.sebab,
    bulanTerakhir: terakhir >= 0 ? terakhir + 1 : null,
  };
}
