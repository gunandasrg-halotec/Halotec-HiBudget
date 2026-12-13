/**
 * API-30 Laporan Kas Mingguan (US-59, FR-40, FR-56): proyeksi (anggaran kas bulan itu),
 * realisasi dari salinan Jurnal, dan selisih. Dipakai pula ekspor (US-60) lewat `baca`.
 */
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PintuRealisasi } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AnggaranKasService, pastikanBulan } from '../anggaran-kas/anggaran-kas.service.js';
import { mingguDariTanggal } from '../anggaran-kas/bangkit.js';
import { GerbangRealisasiService } from '../realisasi/gerbang.service.js';
import {
  susunLaporanKas,
  type BarisLaporanKas,
  type HasilLaporanKas,
  type MasukanRealisasi,
} from './kas-mingguan-hitung.js';

type D = Prisma.Decimal;
const NOL = new Prisma.Decimal(0);

export interface LaporanKasMingguan extends HasilLaporanKas {
  year: number;
  month: number;
  /** Status dokumen anggaran kas bulan itu; null bila belum dibuat. */
  statusDokumen: string | null;
  /** Gerbang kas RUL-25/BR-22: bila tertutup, kolom realisasi "—" dengan `sebab`. */
  gerbang: PintuRealisasi;
  /** Realisasi ada isinya (gerbang terbuka dan ada data salinan). */
  adaRealisasi: boolean;
  /** Catatan untuk pengguna: realisasi belum lengkap, tak dapat diturunkan per baris, dll. */
  catatan: string[];
}

@Injectable()
export class LaporanKasMingguanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kas: AnggaranKasService,
    private readonly gerbangService: GerbangRealisasiService,
  ) {}

  async baca(year: number, month: number): Promise<LaporanKasMingguan> {
    pastikanBulan(month);
    const gerbang = (await this.gerbangService.baca(year)).bulan[month - 1]!.kas;
    const dok = await this.prisma.anggaranKasBulanan.findFirst({
      where: { month, tahun: { year } },
      select: { status: true },
    });
    const kosong = susunLaporanKas({ saldoAwalBulan: NOL, penerimaan: [], pengeluaran: [] }, null);
    if (!dok) {
      return {
        ...kosong,
        baris: [],
        year,
        month,
        statusDokumen: null,
        gerbang,
        adaRealisasi: false,
        catatan: ['Anggaran kas bulan ini belum dibuat, sehingga belum ada proyeksi.'],
      };
    }

    const r = await this.kas.rinci(year, month, { peran: [], super: false });
    const proyeksi = {
      saldoAwalBulan: new Prisma.Decimal(r.saldoAwalBulan),
      penerimaan: r.penerimaan.map((b) => ({
        jenis: 'penerimaan' as const,
        sumber: b.sumber,
        label: b.label,
        keterangan: b.keterangan,
        akun: b.akun,
        diLuarAnggaran: b.diLuarAnggaran,
        minggu: b.minggu.map((v) => new Prisma.Decimal(v)),
      })),
      pengeluaran: r.pengeluaran.map((b) => ({
        jenis: 'pengeluaran' as const,
        sumber: b.sumber,
        label: b.label,
        keterangan: b.keterangan,
        akun: b.akun,
        diLuarAnggaran: b.diLuarAnggaran,
        minggu: b.minggu.map((v) => new Prisma.Decimal(v)),
      })),
    };

    const realisasi = gerbang.terbuka ? await this.realisasi(year, month) : null;
    const hasil = susunLaporanKas(proyeksi, realisasi);
    const catatan: string[] = [];
    if (!gerbang.terbuka && gerbang.sebab) catatan.push(gerbang.sebab);
    else if (!realisasi) catatan.push(`Belum ada realisasi lengkap untuk bulan ${month} ${year}.`);
    if (realisasi?.pengeluaranMinggu) {
      catatan.push(
        'Pengeluaran per minggu dihitung dari mutasi kredit akun kas dan bank di buku besar menurut tanggal transaksi, tanpa pemindahan antarrekening (K-41). Rincian per baris anggaran tidak tersedia ("—"): lawan akun tiap pembayaran menunggu MCP Jurnal.',
      );
    } else if (realisasi) {
      catatan.push(
        'Pengeluaran per minggu dan per baris belum tersedia: bulan ini belum memuat mutasi kas dari buku besar (impor CSV atau MCP). Total pengeluaran bulan dihitung dari saldo bank (saldo awal + penerimaan − saldo akhir).',
      );
    }
    return {
      ...hasil,
      year,
      month,
      statusDokumen: dok.status,
      gerbang,
      adaRealisasi: realisasi !== null,
      catatan,
    };
  }

  /** Realisasi bulan itu dari `real_payment` dan `real_bank_balance`; null bila belum ada data. */
  private async realisasi(year: number, month: number): Promise<MasukanRealisasi | null> {
    const dari = new Date(Date.UTC(year, month - 1, 1));
    const sampai = new Date(Date.UTC(year, month, 1));
    const sebelum = new Date(Date.UTC(year, month - 2, 1));
    const [bayar, saldo, keluar] = await Promise.all([
      this.prisma.realisasiPenerimaan.findMany({
        where: { paidDate: { gte: dari, lt: sampai } },
        select: { paidDate: true, amount: true },
      }),
      this.prisma.realisasiSaldoBank.findMany({
        where: { asOfDate: { gte: sebelum, lt: sampai } },
        select: { asOfDate: true, balance: true },
      }),
      this.prisma.realisasiPengeluaranKas.findMany({
        where: { paidDate: { gte: dari, lt: sampai } },
        select: { paidDate: true, amount: true },
      }),
    ]);
    const jumlahSaldo = (rentang: [Date, Date]): D | null => {
      const isi = saldo.filter((s) => s.asOfDate >= rentang[0] && s.asOfDate < rentang[1]);
      return isi.length ? isi.reduce((a, s) => a.add(s.balance), NOL) : null;
    };
    const saldoAkhir = jumlahSaldo([dari, sampai]);
    const saldoAwal = jumlahSaldo([sebelum, dari]);
    if (bayar.length === 0 && saldoAkhir === null) return null;
    const minggu: D[] = [NOL, NOL, NOL, NOL];
    for (const b of bayar) {
      const w = mingguDariTanggal(b.paidDate.getUTCDate()) - 1;
      minggu[w] = minggu[w]!.add(b.amount);
    }
    let pengeluaranMinggu: D[] | null = null;
    if (keluar.length > 0) {
      pengeluaranMinggu = [NOL, NOL, NOL, NOL];
      for (const k of keluar) {
        const w = mingguDariTanggal(k.paidDate.getUTCDate()) - 1;
        pengeluaranMinggu[w] = pengeluaranMinggu[w]!.add(k.amount);
      }
    }
    return { penerimaanMinggu: minggu, pengeluaranMinggu, saldoAwal, saldoAkhir };
  }
}

export type { BarisLaporanKas };
