/**
 * Dokumen anggaran tahunan (US-19, API-11, ENT-14, FR-11, FR-14j, BR-01, K-24).
 *
 * Setiap tahun anggaran memiliki dokumen; versi pertama dibuat bersama tahunnya. Hanya satu
 * versi `berlaku` per tahun — ditegakkan indeks unik parsial di basis data (SRS-D02).
 * Transisi status (ajukan, setujui, tolak, tutup, buka kembali) adalah API-17 (Sprint 4);
 * `selaraskanStatusTahun` sudah disiapkan agar status tahun selalu mengikuti dokumennya.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  hakAnggaranTahunan,
  statusTahunDariDokumen,
  statusTampilTahunan,
  type HakAnggaranTahunan,
  type KodeCakupan,
  type KodePeran,
  type StatusAnggaranTahunan,
  type StatusTampilTahunan,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { pastikanDapatDisunting, tandaBerlaku } from './penyesuaian.js';
import { galat } from '../galat.js';

type Klien = Prisma.TransactionClient | PrismaService;

export interface Penonton {
  peran: KodePeran[];
  super: boolean;
  cakupan: KodeCakupan;
}

export interface RingkasanAnggaranTahunan {
  id: string;
  year: number;
  version: number;
  status: StatusAnggaranTahunan;
  statusTampil: StatusTampilTahunan;
  persetujuan: { gaf: string | null; dir: string | null };
  diajukan: string | null;
  ditutup: string | null;
  catatanBukaKembali: string | null;
  /** Alasan penolakan terakhir, selama dokumen kembali berstatus draf (US-29, BR-07). */
  catatanTolak: string | null;
  /** US-85 — Target Penjualan tahun itu (string desimal, tanpa PPN); `null` = belum diisi. */
  targetPenjualan: string | null;
  hak: HakAnggaranTahunan;
  /** Cakupan pengisian pengguna; baris akun di luar cakupan terkunci (K-15, SRS-S05). */
  cakupan: KodeCakupan;
}

/** Membuat dokumen versi 1 berstatus draf untuk tahun yang baru dibuat. */
export async function buatDokumenAwal(
  klien: Klien,
  fiscalYearId: string,
  oleh: string | null,
): Promise<void> {
  await klien.anggaranTahunan.create({
    data: { fiscalYearId, version: 1, status: 'draf', createdBy: oleh, updatedBy: oleh },
  });
}

/** FR-01 — status tahun anggaran mengikuti dokumen anggaran tahunannya. */
export async function selaraskanStatusTahun(
  klien: Klien,
  fiscalYearId: string,
  status: StatusAnggaranTahunan,
): Promise<void> {
  await klien.tahunAnggaran.update({
    where: { id: fiscalYearId },
    data: { status: statusTahunDariDokumen(status) },
  });
}

@Injectable()
export class AnggaranTahunanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Dokumen yang sedang dipakai: versi berlaku bila ada, selain itu versi terbaru. */
  async dokumen(year: number) {
    const tahun = await this.prisma.tahunAnggaran.findUnique({ where: { year } });
    if (!tahun) throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${year} tidak ada.`));
    const semua = await this.prisma.anggaranTahunan.findMany({
      where: { fiscalYearId: tahun.id },
      orderBy: { version: 'desc' },
    });
    const dok = semua.find((d) => d.status === 'berlaku') ?? semua[0];
    if (!dok) {
      throw new NotFoundException(galat('ERR-04', `Tahun ${year} belum punya dokumen anggaran.`));
    }
    return { tahun, dok };
  }

  async ringkas(year: number, penonton: Penonton): Promise<RingkasanAnggaranTahunan> {
    const { dok } = await this.dokumen(year);
    const gaf = dok.approvedGafAt !== null;
    const tolak =
      dok.status === 'draf'
        ? await this.prisma.persetujuan.findFirst({
            where: { docType: 'annual', docId: dok.id, decision: 'tolak' },
            orderBy: { decidedAt: 'desc' },
            select: { reason: true },
          })
        : null;
    return {
      id: dok.id,
      year,
      version: dok.version,
      status: dok.status,
      statusTampil: statusTampilTahunan(dok.status, gaf),
      persetujuan: {
        gaf: dok.approvedGafAt?.toISOString() ?? null,
        dir: dok.approvedDirAt?.toISOString() ?? null,
      },
      diajukan: dok.submittedAt?.toISOString() ?? null,
      ditutup: dok.closedAt?.toISOString() ?? null,
      catatanBukaKembali: dok.reopenedReason,
      catatanTolak: tolak?.reason ?? null,
      targetPenjualan: dok.salesTarget?.toFixed(2) ?? null,
      hak: hakAnggaranTahunan(penonton.peran, penonton.super, dok.status, gaf),
      cakupan: penonton.cakupan,
    };
  }

  /**
   * US-85 — mengisi atau mengubah Target Penjualan (satu nilai per tahun, tanpa PPN, K-53).
   * Hanya selama dokumen dapat disunting (BR-02); perubahan tercatat di Log Audit dengan
   * penanda versi berlaku. `null` mengosongkan target ("Target belum diisi").
   */
  async ubahTarget(
    year: number,
    nilai: string | null,
    aktor: { id: string; peran: KodePeran | null },
  ): Promise<string | null> {
    const { dok } = await this.dokumen(year);
    pastikanDapatDisunting(dok, year);
    const baru = nilai === null ? null : new Prisma.Decimal(nilai);
    const lama = dok.salesTarget;
    const teks = (d: Prisma.Decimal | null) => d?.toFixed(2) ?? 'belum diisi';
    await this.prisma.$transaction(async (trx) => {
      await trx.anggaranTahunan.update({
        where: { id: dok.id },
        data: { salesTarget: baru, updatedBy: aktor.id },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'anggaran_tahunan.target_penjualan_diubah',
          entity: 'annual_budget',
          entityId: dok.id,
          summary: `Mengubah Target Penjualan ${year} versi ${dok.version}: ${teks(lama)} → ${teks(baru)}${tandaBerlaku(dok.status)}`,
          before: { targetPenjualan: lama?.toFixed(2) ?? null },
          after: { targetPenjualan: baru?.toFixed(2) ?? null },
        },
        trx,
      );
    });
    return baru?.toFixed(2) ?? null;
  }
}
