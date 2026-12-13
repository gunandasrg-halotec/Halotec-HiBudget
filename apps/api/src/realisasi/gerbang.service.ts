/**
 * US-50 — gerbang realisasi (RUL-25, BR-22, BR-25, FR-53). Satu-satunya tempat API
 * memutuskan apakah realisasi suatu tahun/bulan boleh ditarik atau ditampilkan.
 */
import { Injectable } from '@nestjs/common';
import { hitungGerbang, type GerbangRealisasi } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class GerbangRealisasiService {
  constructor(private readonly prisma: PrismaService) {}

  /** Gerbang 12 bulan untuk `year`; tahun yang belum dibuat tetap menghasilkan gerbang tertutup. */
  async baca(year: number): Promise<GerbangRealisasi> {
    const tahun = await this.prisma.tahunAnggaran.findUnique({
      where: { year },
      select: { status: true, anggaranKas: { select: { month: true, status: true } } },
    });
    const statusKas: Record<number, string> = {};
    for (const k of tahun?.anggaranKas ?? []) statusKas[k.month] = k.status;
    return hitungGerbang(year, tahun?.status ?? null, statusKas);
  }
}
