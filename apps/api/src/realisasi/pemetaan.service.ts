/**
 * US-52 — pemetaan produk Jurnal → proyek HiBudget (SRS-I06, K-16, RSK-03).
 *
 * Invoice yang produknya belum dipetakan tetap tersimpan dengan `project_id` kosong dan
 * dilaporkan di sini agar dipetakan. Memetakan sebuah produk langsung menerapkan hasilnya
 * ke seluruh invoice tersalin produk itu, tanpa menunggu sinkron berikutnya; sinkron
 * berikutnya memakai pemetaan yang sama (`Proyek.jurnalProductId`).
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';

export interface ProdukTakTerpetakan {
  /** Kosong bila invoice tidak membawa produk sama sekali. */
  produkId: string | null;
  produkNama: string | null;
  jumlahInvoice: number;
  totalInvoice: string;
}

export interface PilihanProyek {
  id: string;
  kode: string;
  nama: string;
  produkId: string | null;
  produkNama: string | null;
}

export interface LaporanPemetaan {
  takTerpetakan: ProdukTakTerpetakan[];
  jumlahInvoiceTakTerpetakan: number;
  proyek: PilihanProyek[];
}

export interface AktorPemetaan {
  id: string;
  peranAudit: string | null;
}

@Injectable()
export class PemetaanProdukService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async laporan(): Promise<LaporanPemetaan> {
    const kelompok = await this.prisma.realisasiInvoice.groupBy({
      by: ['jurnalProductId', 'jurnalProductName'],
      where: { projectId: null },
      _count: { _all: true },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
    });
    const proyek = await this.prisma.proyek.findMany({
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true, jurnalProductId: true, jurnalProductName: true },
    });
    return {
      takTerpetakan: kelompok.map((k) => ({
        produkId: k.jurnalProductId,
        produkNama: k.jurnalProductName,
        jumlahInvoice: k._count._all,
        totalInvoice: (k._sum.amount ?? 0).toString(),
      })),
      jumlahInvoiceTakTerpetakan: kelompok.reduce((n, k) => n + k._count._all, 0),
      proyek: proyek.map((p) => ({
        id: p.id,
        kode: p.code,
        nama: p.name,
        produkId: p.jurnalProductId,
        produkNama: p.jurnalProductName,
      })),
    };
  }

  /** Memetakan produk Jurnal ke satu proyek dan menerapkannya ke invoice tersalin. */
  async petakan(
    masukan: { produkId: string; projectId: string },
    aktor: AktorPemetaan,
  ): Promise<{ invoiceDiperbarui: number }> {
    return this.prisma.$transaction(async (trx) => {
      const proyek = await trx.proyek.findUnique({ where: { id: masukan.projectId } });
      if (!proyek) throw new NotFoundException(galat('ERR-04', 'Proyek tidak ditemukan.'));
      const lain = await trx.proyek.findFirst({
        where: { jurnalProductId: masukan.produkId, id: { not: proyek.id } },
        select: { code: true },
      });
      if (lain) {
        throw new UnprocessableEntityException(
          galat(
            'ERR-04',
            `Produk ini sudah dipetakan ke proyek ${lain.code}; lepaskan dulu pemetaannya.`,
          ),
        );
      }
      const contoh = await trx.realisasiInvoice.findFirst({
        where: { jurnalProductId: masukan.produkId },
        select: { jurnalProductName: true },
      });
      await trx.proyek.update({
        where: { id: proyek.id },
        data: {
          jurnalProductId: masukan.produkId,
          jurnalProductName: contoh?.jurnalProductName ?? proyek.jurnalProductName,
          updatedBy: aktor.id,
        },
      });
      const { count } = await trx.realisasiInvoice.updateMany({
        where: { jurnalProductId: masukan.produkId },
        data: { projectId: proyek.id },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'proyek.produk_dipetakan',
          entity: 'project',
          entityId: proyek.id,
          summary: `Produk Jurnal ${masukan.produkId} dipetakan ke proyek ${proyek.code} (${count} invoice)`,
          before: { jurnalProductId: proyek.jurnalProductId },
          after: { jurnalProductId: masukan.produkId },
        },
        trx,
      );
      return { invoiceDiperbarui: count };
    });
  }

  /** Melepas pemetaan proyek; invoice produk itu kembali tercatat sebagai belum terpetakan. */
  async lepas(projectId: string, aktor: AktorPemetaan): Promise<{ invoiceDiperbarui: number }> {
    return this.prisma.$transaction(async (trx) => {
      const proyek = await trx.proyek.findUnique({ where: { id: projectId } });
      if (!proyek) throw new NotFoundException(galat('ERR-04', 'Proyek tidak ditemukan.'));
      const { count } = await trx.realisasiInvoice.updateMany({
        where: { projectId },
        data: { projectId: null },
      });
      await trx.proyek.update({
        where: { id: projectId },
        data: { jurnalProductId: null, updatedBy: aktor.id },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'proyek.produk_dilepas',
          entity: 'project',
          entityId: projectId,
          summary: `Pemetaan produk Jurnal proyek ${proyek.code} dilepas (${count} invoice)`,
          before: { jurnalProductId: proyek.jurnalProductId },
          after: { jurnalProductId: null },
        },
        trx,
      );
      return { invoiceDiperbarui: count };
    });
  }
}
