/** API-28 — Anggaran vs Realisasi (US-57, FR-38, FR-54). Dipakai ulang oleh ekspor (US-60). */
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BULAN_PANJANG } from '@hibudget/shared';
import { galat } from '../../galat.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DataLaporanService } from '../data-laporan.service.js';
import { hitungAvr, type LaporanAvr } from './hitung.js';

export interface HasilAvr extends LaporanAvr {
  tahun: number;
  dari: number;
  sampai: number;
  dokumen: { id: string; version: number; status: string };
  /** Bulan dalam rentang yang realisasinya tersedia (RUL-26). */
  bulanTerealisasi: number[];
  status: 'penuh' | 'sebagian' | 'kosong';
  /** Alasan realisasi "—" atau sebagian (RUL-25, FR-53); `null` bila penuh. */
  sebab: string | null;
  /**
   * Memo PPN (K-53, K-54): realisasi penjualan pada laporan ini tanpa PPN; invoice terbit pada bulan
   * terealisasi dalam rentang memuat PPN sebesar `pajak`. `null` bila tidak ada realisasi.
   */
  memoPpn: { pajak: string; totalInvoice: string } | null;
}

@Injectable()
export class AvrService {
  constructor(
    private readonly data: DataLaporanService,
    private readonly prisma: PrismaService,
  ) {}

  async baca(year: number, dari = 1, sampai = 12): Promise<HasilAvr> {
    if (!Number.isInteger(year)) {
      throw new BadRequestException(galat('ERR-04', 'Tahun tidak valid.'));
    }
    if (![dari, sampai].every((b) => Number.isInteger(b) && b >= 1 && b <= 12) || dari > sampai) {
      throw new BadRequestException(
        galat('ERR-04', 'Rentang bulan harus 1–12 dengan bulan awal ≤ bulan akhir.'),
      );
    }
    const d = await this.data.muat(year);
    const bulan = Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i);
    const terealisasi = bulan.filter((b) => d.bulanTerealisasi[b - 1]);
    const status =
      terealisasi.length === 0
        ? 'kosong'
        : terealisasi.length === bulan.length
          ? 'penuh'
          : 'sebagian';

    let sebab: string | null = null;
    if (status === 'kosong') {
      sebab = d.gerbang.akrual.terbuka
        ? 'Belum ada data realisasi dari Jurnal pada rentang bulan ini.'
        : d.gerbang.akrual.sebab;
    } else if (status === 'sebagian') {
      const belum = bulan.filter((b) => !terealisasi.includes(b));
      sebab = `Realisasi baru tersedia sampai ${BULAN_PANJANG[terealisasi[terealisasi.length - 1]! - 1]}; serapan dihitung terhadap anggaran seluruh rentang (belum ada: ${belum.map((b) => BULAN_PANJANG[b - 1]).join(', ')}).`;
    }

    let memoPpn: HasilAvr['memoPpn'] = null;
    if (terealisasi.length > 0) {
      const invoice = await this.prisma.realisasiInvoice.findMany({
        where: {
          issueDate: {
            gte: new Date(Date.UTC(year, 0, 1)),
            lt: new Date(Date.UTC(year + 1, 0, 1)),
          },
        },
        select: { issueDate: true, amount: true, taxAmount: true },
      });
      let pajak = new Prisma.Decimal(0);
      let total = new Prisma.Decimal(0);
      for (const i of invoice) {
        if (!terealisasi.includes(i.issueDate.getUTCMonth() + 1)) continue;
        pajak = pajak.add(i.taxAmount);
        total = total.add(i.amount);
      }
      memoPpn = { pajak: pajak.toFixed(2), totalInvoice: total.toFixed(2) };
    }

    return {
      memoPpn,
      tahun: d.tahun,
      dari,
      sampai,
      dokumen: d.dokumen,
      bulanTerealisasi: terealisasi,
      status,
      sebab,
      ...hitungAvr({
        anggaran: d.anggaran,
        realisasi: d.realisasi,
        bulan,
        terealisasi,
        target: d.target,
        terealisasiYtd: Array.from({ length: sampai }, (_, i) => i + 1).filter(
          (b) => d.bulanTerealisasi[b - 1],
        ),
      }),
    };
  }
}
