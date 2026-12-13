/**
 * Transisi status anggaran tahunan (API-17, FR-14j, FR-24, FR-27, K-04, K-24).
 *
 * US-28: **ajukan** — draf → diajukan (tahap 1, menunggu GAF Manajer). Dokumen langsung
 * terkunci (BR-02) karena seluruh titik akhir nilai memeriksa keadaan dokumen, dan
 * penyetuju tahap 1 menerima notifikasi (FR-28).
 */
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { KodePeran } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { PEMBERITAHU_STATUS, type PemberitahuStatus } from '../notifikasi/pemberitahu.js';
import { penggunaBerperan } from '../persetujuan/penerima.js';
import { AnggaranTahunanService, selaraskanStatusTahun } from './anggaran-tahunan.service.js';

export interface AktorTransisi {
  id: string;
  /** Peran yang dicatat di audit (`peranAktor`). */
  peran: KodePeran | null;
}

@Injectable()
export class TransisiTahunanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly anggaran: AnggaranTahunanService,
    private readonly audit: AuditService,
    @Inject(PEMBERITAHU_STATUS) private readonly pemberitahu: PemberitahuStatus,
  ) {}

  /** US-28 — mengajukan dokumen draf untuk persetujuan berjenjang. */
  async ajukan(year: number, aktor: AktorTransisi): Promise<void> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const sebutan = `Anggaran Tahunan ${year} versi ${dok.version}`;

    await this.prisma.$transaction(async (tx) => {
      // Bersyarat pada status draf agar dua pengajuan bersamaan tidak sama-sama lolos.
      const hasil = await tx.anggaranTahunan.updateMany({
        where: { id: dok.id, status: 'draf' },
        data: {
          status: 'diajukan',
          submittedAt: new Date(),
          submittedBy: aktor.id,
          // Pengajuan ulang setelah ditolak memulai alur dari tahap 1 lagi (FR-26).
          approvedGafAt: null,
          approvedGafBy: null,
          approvedDirAt: null,
          approvedDirBy: null,
          updatedBy: aktor.id,
        },
      });
      if (hasil.count === 0) {
        throw new ConflictException(
          galat('ERR-03', `${sebutan} berstatus ${dok.status}; hanya draf yang dapat diajukan.`),
        );
      }
      await selaraskanStatusTahun(tx, tahun.id, 'diajukan');
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'anggaran_tahunan.ajukan',
          entity: 'annual_budget',
          entityId: dok.id,
          summary: `Mengajukan ${sebutan} — menunggu GAF Manajer (tahap 1)`,
          before: { status: dok.status },
          after: { status: 'diajukan' },
        },
        tx,
      );
    });

    await this.pemberitahu.beritahu({
      peristiwa: 'diajukan',
      docType: 'annual',
      docId: dok.id,
      sebutan,
      tautan: 'setuju',
      kepada: await penggunaBerperan(this.prisma, ['gaf']),
      oleh: aktor.id,
      keterangan: 'Tahap 1 — menunggu keputusan GAF Manajer.',
    });
  }
}
