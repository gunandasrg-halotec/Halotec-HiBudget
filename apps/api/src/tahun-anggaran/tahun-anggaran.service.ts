/**
 * Tahun anggaran (US-13, API-05, ENT-04, FR-01).
 *
 * Status tahun anggaran mengikuti dokumen anggaran tahunannya (mockup `P.tahun`, K-24):
 * transisinya milik US-19 dan alur persetujuan (US-28…), bukan titik akhir ini. Di sini
 * hanya: membuat tahun baru berstatus `penyusunan` dan mengatur saldo kas awal (FR-16).
 */
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { tahunAktif, type StatusTahunAnggaran } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { buatDokumenAwal } from '../anggaran-tahunan/anggaran-tahunan.service.js';

export interface Aktor {
  id: string;
  peran: string | null;
}

export interface RingkasanTahun {
  id: string;
  year: number;
  status: StatusTahunAnggaran;
  openingCash: string;
  aktif: boolean;
  /** Versi dokumen anggaran tahunan yang berlaku (BR-01), bila ada. */
  versiBerlaku: number | null;
}

export interface DaftarTahun {
  aktif: number | null;
  daftar: RingkasanTahun[];
}

@Injectable()
export class TahunAnggaranService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async daftar(): Promise<DaftarTahun> {
    const baris = await this.prisma.tahunAnggaran.findMany({
      orderBy: { year: 'desc' },
      include: {
        anggaran: { where: { status: { in: ['berlaku', 'ditutup'] } }, select: { version: true } },
      },
    });
    const aktif = tahunAktif(baris.map((b) => ({ year: b.year, status: b.status })));
    return {
      aktif,
      daftar: baris.map((b) => ({
        id: b.id,
        year: b.year,
        status: b.status,
        openingCash: b.openingCash.toFixed(2),
        aktif: b.year === aktif,
        versiBerlaku: b.anggaran[0]?.version ?? null,
      })),
    };
  }

  async buat(year: number, openingCash: string | undefined, aktor: Aktor): Promise<RingkasanTahun> {
    try {
      const baru = await this.prisma.$transaction(async (trx) => {
        const t = await trx.tahunAnggaran.create({
          data: {
            year,
            status: 'penyusunan',
            openingCash: new Prisma.Decimal(openingCash ?? '0'),
            createdBy: aktor.id,
            updatedBy: aktor.id,
          },
        });
        // US-19: setiap tahun anggaran lahir bersama dokumen anggaran tahunan versi 1 (draf).
        await buatDokumenAwal(trx, t.id, aktor.id);
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peran,
            action: 'tahun_anggaran.dibuat',
            entity: 'fiscal_year',
            entityId: t.id,
            summary: `Membuat tahun anggaran ${year} (saldo kas awal ${t.openingCash.toFixed(2)})`,
            after: { year, status: t.status, openingCash: t.openingCash.toFixed(2) },
          },
          trx,
        );
        return t;
      });
      return this.ringkas(baru.id);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new UnprocessableEntityException(
          galat('ERR-04', `Tahun anggaran ${year} sudah ada.`),
        );
      }
      throw e;
    }
  }

  async ubahSaldoAwal(year: number, openingCash: string, aktor: Aktor): Promise<RingkasanTahun> {
    const lama = await this.prisma.tahunAnggaran.findUnique({ where: { year } });
    if (!lama) throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${year} tidak ada.`));

    await this.prisma.$transaction(async (trx) => {
      const t = await trx.tahunAnggaran.update({
        where: { year },
        data: { openingCash: new Prisma.Decimal(openingCash), updatedBy: aktor.id },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'tahun_anggaran.saldo_awal_diubah',
          entity: 'fiscal_year',
          entityId: t.id,
          summary: `Mengubah saldo kas awal ${year}: ${lama.openingCash.toFixed(2)} → ${t.openingCash.toFixed(2)}`,
          before: { openingCash: lama.openingCash.toFixed(2) },
          after: { openingCash: t.openingCash.toFixed(2) },
        },
        trx,
      );
    });
    return this.ringkas(lama.id);
  }

  private async ringkas(id: string): Promise<RingkasanTahun> {
    const { daftar } = await this.daftar();
    return daftar.find((t) => t.id === id)!;
  }
}
