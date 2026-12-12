/**
 * Perpindahan kategori proyek (US-15, FR-04, K-26).
 *
 * US-16 menambahkan pemindahan nilai anggaran proyek (FR-04a) ke dalam transaksi yang sama.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { NAMA_KATEGORI, type KategoriPendapatan } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { ProyekService, type Aktor, type RingkasanProyek } from './proyek.service.js';

@Injectable()
export class KategoriProyekService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly proyek: ProyekService,
  ) {}

  async pindahkan(
    id: string,
    year: number,
    kategori: KategoriPendapatan,
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    await this.prisma.$transaction(async (trx) => {
      const pt = await trx.proyekTahun.findFirst({
        where: { projectId: id, tahun: { year } },
        include: { proyek: true },
      });
      if (!pt) {
        throw new NotFoundException(galat('ERR-04', `Proyek tidak terdaftar pada tahun ${year}.`));
      }
      if (pt.category === kategori) return;

      await trx.proyekTahun.update({
        where: { id: pt.id },
        data: { category: kategori, updatedBy: aktor.id },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.kategori_diubah',
          entity: 'project',
          entityId: id,
          summary:
            `Memindahkan ${pt.proyek.code} ${pt.proyek.name} ${year}: ` +
            `${NAMA_KATEGORI[pt.category]} → ${NAMA_KATEGORI[kategori]}`,
          before: { year, category: pt.category },
          after: { year, category: kategori },
        },
        trx,
      );
    });
    return this.proyek.satu(id, year);
  }
}
