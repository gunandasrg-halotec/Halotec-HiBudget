/**
 * Dokumen anggaran kas bulanan (ENT-20, FR-15, FR-23a, FR-25, K-12, K-20).
 *
 * US-30 hanya membutuhkan dokumen dan statusnya untuk alur persetujuan paralel. Baris,
 * nilai per minggu, dan saldo berantai menyusul pada US-42…US-46; API-22 kelak
 * memperluas ringkasan `GET /cash/:year/:month` di sini dengan baris-barisnya.
 */
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  hakAnggaranKas,
  NAMA_STATUS_KAS,
  sebutanAnggaranKas,
  type HakAnggaranKas,
  type KodePeran,
  type StatusAnggaranKas,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { galat } from '../galat.js';

export interface PenontonKas {
  peran: KodePeran[];
  super: boolean;
}

export interface RingkasanAnggaranKas {
  id: string;
  year: number;
  month: number;
  status: StatusAnggaranKas;
  /** Label status untuk antarmuka (mockup `statusChip`). */
  statusTampil: string;
  /** Waktu persetujuan per kursi; paralel, urutan bebas (K-12). */
  persetujuan: { gaf: string | null; dir: string | null };
  diajukan: string | null;
  /** Alasan penolakan terakhir selama dokumen kembali ke draf (FR-26, mockup "Dikembalikan dengan catatan"). */
  catatanTolak: string | null;
  /** Alasan pembukaan kembali terakhir (ENT-20 `reopened_reason`, US-32). */
  catatanBukaKembali: string | null;
  hak: HakAnggaranKas;
}

/** Bulan 1–12 (ENT-20 `month`). */
export function pastikanBulan(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new BadRequestException(galat('ERR-04', 'Bulan harus di antara 1 dan 12.'));
  }
}

@Injectable()
export class AnggaranKasService {
  constructor(private readonly prisma: PrismaService) {}

  async dokumen(year: number, month: number) {
    pastikanBulan(month);
    const dok = await this.prisma.anggaranKasBulanan.findFirst({
      where: { month, tahun: { year } },
    });
    if (!dok) {
      throw new NotFoundException(galat('ERR-04', `${sebutanAnggaranKas(year, month)} belum ada.`));
    }
    return dok;
  }

  async ringkas(year: number, month: number, penonton: PenontonKas): Promise<RingkasanAnggaranKas> {
    const dok = await this.dokumen(year, month);
    const disetujui = { gaf: dok.approvedGafAt !== null, dir: dok.approvedDirAt !== null };
    const tolak =
      dok.status === 'draf'
        ? await this.prisma.persetujuan.findFirst({
            where: { docType: 'monthly_cash', docId: dok.id, decision: 'tolak' },
            orderBy: { decidedAt: 'desc' },
            select: { reason: true },
          })
        : null;
    return {
      id: dok.id,
      year,
      month,
      status: dok.status,
      statusTampil: NAMA_STATUS_KAS[dok.status],
      persetujuan: {
        gaf: dok.approvedGafAt?.toISOString() ?? null,
        dir: dok.approvedDirAt?.toISOString() ?? null,
      },
      diajukan: dok.status === 'draf' ? null : (dok.submittedAt?.toISOString() ?? null),
      catatanTolak: tolak?.reason ?? null,
      catatanBukaKembali: dok.reopenedReason,
      hak: hakAnggaranKas(penonton.peran, penonton.super, dok.status, disetujui),
    };
  }
}
