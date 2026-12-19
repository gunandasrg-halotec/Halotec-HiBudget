/**
 * Pembaca data bersama untuk Dasbor dan laporan (US-53…US-59): anggaran dan realisasi akrual
 * per akun per bulan, beserta gerbang RUL-25. Satu tempat agar seluruh layar membaca
 * anggaran "dokumen yang dipakai" dan realisasi dengan cara yang sama (BR-12, BR-25).
 *
 * Realisasi tidak pernah diisi dari HiBudget (BR-14); bulan yang gerbangnya tertutup atau
 * yang belum punya data dianggap *belum terealisasi* — bukan nol (RUL-26, FR-53).
 */
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { JENIS_LABA_RUGI, type GerbangRealisasi, type JenisAkun } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { GerbangRealisasiService } from '../realisasi/gerbang.service.js';
import { kodeIndukAkun } from '../baris-anggaran/baris-anggaran.service.js';
import { pecahOmzet, type OmzetBulanan } from './omzet.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export const nolBulanLaporan = (): D[] => Array.from({ length: 12 }, () => NOL);

/** Satu akun laba rugi dengan nilai 12 bulan (indeks 0 = Januari). */
export interface AkunBulan {
  id: string;
  code: string;
  name: string;
  type: JenisAkun;
  /** Akun induk, mis. `5-00000`; `8-00000`/`9-00000` untuk lain-lain. */
  induk: { code: string; name: string };
  /** Kelompok akun (ENT-04), mis. "Purchasing"; `null` bila akun tidak berkelompok. */
  kelompok: { code: string; name: string } | null;
  bulan: D[];
}

export interface DataLaporan {
  tahun: number;
  /** Dokumen anggaran yang dipakai (berlaku, selain itu versi terbaru). */
  dokumen: { id: string; version: number; status: string };
  /** US-88 — Target Penjualan tahunan dokumen itu (tanpa PPN); `null` = belum diisi. */
  target: D | null;
  /** Id tahun anggaran (untuk nilai proyek). */
  fiscalYearId: string;
  gerbang: GerbangRealisasi;
  /** Anggaran akun laba rugi; akun penjualan dijumlah atas seluruh kategori (BR-11). */
  anggaran: AkunBulan[];
  /** Realisasi akrual akun laba rugi; kosong untuk bulan yang belum terealisasi. */
  realisasi: AkunBulan[];
  /** `true` bila gerbang akrual terbuka **dan** bulan itu punya data realisasi (RUL-26). Indeks 0 = Januari. */
  bulanTerealisasi: boolean[];
}

export function jumlahBulan(nilai: readonly D[], bulan: readonly number[]): D {
  return bulan.reduce((s, b) => s.add(nilai[b - 1] ?? NOL), NOL);
}

@Injectable()
export class DataLaporanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gerbangService: GerbangRealisasiService,
    private readonly anggaranTahunan: AnggaranTahunanService,
  ) {}

  async muat(year: number): Promise<DataLaporan> {
    const { tahun, dok } = await this.anggaranTahunan.dokumen(year);
    const gerbang = await this.gerbangService.baca(year);

    const [baris, real] = await Promise.all([
      this.prisma.barisAnggaranTahunan.findMany({
        where: { annualBudgetId: dok.id, akun: { type: { in: [...JENIS_LABA_RUGI] } } },
        select: { accountId: true, month: true, amount: true },
      }),
      gerbang.akrual.terbuka
        ? this.prisma.realisasiAkunBulan.findMany({
            where: { fiscalYearId: tahun.id, akun: { type: { in: [...JENIS_LABA_RUGI] } } },
            select: { accountId: true, month: true, amount: true },
          })
        : Promise.resolve([]),
    ]);

    const idAkun = [
      ...new Set([...baris.map((b) => b.accountId), ...real.map((r) => r.accountId)]),
    ];
    const akun = await this.prisma.akun.findMany({
      where: { id: { in: idAkun } },
      select: {
        id: true,
        code: true,
        name: true,
        type: true,
        kelompok: { select: { code: true, name: true } },
      },
    });
    const kodeInduk = [...new Set(akun.map((a) => kodeIndukAkun(a.code)))];
    const namaInduk = new Map(
      (
        await this.prisma.akun.findMany({
          where: { code: { in: kodeInduk } },
          select: { code: true, name: true },
        })
      ).map((a) => [a.code, a.name]),
    );

    const susun = (isi: { accountId: string; month: number; amount: D }[]): AkunBulan[] => {
      const peta = new Map<string, AkunBulan>();
      for (const r of isi) {
        let a = peta.get(r.accountId);
        if (!a) {
          const meta = akun.find((x) => x.id === r.accountId);
          if (!meta) continue;
          const kode = kodeIndukAkun(meta.code);
          a = {
            id: meta.id,
            code: meta.code,
            name: meta.name,
            type: meta.type as JenisAkun,
            induk: { code: kode, name: namaInduk.get(kode) ?? kode },
            kelompok: meta.kelompok,
            bulan: nolBulanLaporan(),
          };
          peta.set(r.accountId, a);
        }
        a.bulan[r.month - 1] = a.bulan[r.month - 1]!.add(r.amount);
      }
      return [...peta.values()].sort((x, y) => x.code.localeCompare(y.code));
    };

    const adaData = new Set(real.map((r) => r.month));
    const bulanTerealisasi = Array.from(
      { length: 12 },
      (_, i) => gerbang.akrual.terbuka && adaData.has(i + 1),
    );

    return {
      tahun: tahun.year,
      dokumen: { id: dok.id, version: dok.version, status: dok.status },
      target: dok.salesTarget,
      fiscalYearId: tahun.id,
      gerbang,
      anggaran: susun(baris),
      realisasi: susun(real),
      bulanTerealisasi,
    };
  }

  /**
   * RUL-27 — omzet bulanan tahun `year` dipecah menurut tahun terbit invoice. Mengembalikan
   * `null` bila gerbang akrual tertutup (RUL-25). Kas hanya bulan yang gerbang kasnya terbuka
   * (BR-22); bulan lain dikosongkan oleh pemanggil lewat `gerbang.bulan[i].kas`.
   */
  async omzet(year: number, gerbang: GerbangRealisasi): Promise<OmzetBulanan | null> {
    if (!gerbang.akrual.terbuka) return null;
    const dari = new Date(Date.UTC(year, 0, 1));
    const sampai = new Date(Date.UTC(year + 1, 0, 1));
    const bayar = await this.prisma.realisasiPenerimaan.findMany({
      where: { paidDate: { gte: dari, lt: sampai } },
      select: { paidDate: true, invoiceNumber: true, amount: true },
    });
    const nomor = [...new Set(bayar.map((b) => b.invoiceNumber))];
    const invoice = nomor.length
      ? await this.prisma.realisasiInvoice.findMany({
          where: { number: { in: nomor } },
          select: { number: true, issueDate: true },
        })
      : [];
    const tahunInvoice = new Map(invoice.map((i) => [i.number, i.issueDate.getUTCFullYear()]));
    const dibuka = bayar.filter((b) => gerbang.bulan[b.paidDate.getUTCMonth()]?.kas.terbuka);
    return pecahOmzet(year, dibuka, tahunInvoice);
  }
}
