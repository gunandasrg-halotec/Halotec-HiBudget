/**
 * Baris manual B3 (penerimaan lain) dan D4 (pajak & setoran lain) — US-38, FR-14e bag. 3,
 * FR-14f bag. 4, RUL-08, RUL-09, ENT-17.
 *
 * Asisten Manajer Finance menambah baris `source: 'manual'` lalu mengisi jadwalnya lewat API-19;
 * baris dapat dihapus beserta jadwalnya (cascade ENT-18). Setiap tambah/hapus tercatat di Log
 * Audit. Penguncian mengikuti keadaan dokumen tahunan (BR-02, K-24) lewat `@ButuhKeadaan`.
 */
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { formatRupiah } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';
import { galat } from '../galat.js';
import { jumlahDeret, nolBulan } from './hitung.js';
import { deretKas, type AktorKas } from './kas-tahunan.service.js';
import type { BarisKas } from './tipe.js';

/** Bagian yang menerima baris manual. */
export const BAGIAN_MANUAL = ['B3', 'D4'] as const;
export type BagianManual = (typeof BAGIAN_MANUAL)[number];

export const skemaTambahBarisKas = z.object({
  section: z.enum(BAGIAN_MANUAL, { errorMap: () => ({ message: 'Bagian harus B3 atau D4.' }) }),
  label: z
    .string()
    .trim()
    .min(1, 'Uraian baris wajib diisi.')
    .max(200, 'Uraian baris paling banyak 200 karakter.'),
});
export class DtoTambahBarisKas extends createZodDto(skemaTambahBarisKas) {}

const NAMA_BAGIAN: Record<BagianManual, string> = {
  B3: 'B3 Penerimaan lain',
  D4: 'D4 Pajak & setoran lain',
};

@Injectable()
export class BarisManualKasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  /** Menambah baris manual pada B3 atau D4; urutan = setelah baris terakhir bagian itu. */
  async tambah(
    year: number,
    masukan: { section: BagianManual; label: string },
    aktor: AktorKas,
  ): Promise<BarisKas> {
    const { dok } = await this.anggaran.dokumen(year);
    return this.prisma.$transaction(async (trx) => {
      const akhir = await trx.barisKasTahunan.aggregate({
        where: { annualBudgetId: dok.id, section: masukan.section },
        _max: { sort: true },
      });
      const baris = await trx.barisKasTahunan.create({
        data: {
          annualBudgetId: dok.id,
          section: masukan.section,
          source: 'manual',
          label: masukan.label,
          sort: (akhir._max.sort ?? 0) + 1,
          createdBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'kas_tahunan.baris_ditambah',
          entity: 'annual_cash_line',
          entityId: baris.id,
          summary: `Menambah baris kas tahunan ${year} v${dok.version}: ${
            NAMA_BAGIAN[masukan.section]
          } — ${baris.label}${tandaBerlaku(dok.status)}`,
          after: { bagian: baris.section, label: baris.label, sort: baris.sort },
        },
        trx,
      );
      return {
        id: baris.id,
        label: baris.label,
        sumber: 'manual',
        keterangan: 'Manual',
        dapatDiisi: true,
        dapatDihapus: true,
        refType: null,
        refId: null,
        ...deretKas(nolBulan()),
      };
    });
  }

  /** Menghapus baris manual B3/D4 beserta jadwalnya (cascade `annual_cash_amount`). */
  async hapus(year: number, id: string, aktor: AktorKas): Promise<{ dihapus: string }> {
    const { dok } = await this.anggaran.dokumen(year);
    const baris = await this.prisma.barisKasTahunan.findFirst({
      where: { id, annualBudgetId: dok.id },
      include: { nilai: { orderBy: { month: 'asc' } } },
    });
    if (!baris) {
      throw new NotFoundException(galat('ERR-04', 'Baris kas tahunan tidak ditemukan.'));
    }
    if (
      baris.source !== 'manual' ||
      !(BAGIAN_MANUAL as readonly string[]).includes(baris.section)
    ) {
      throw new BadRequestException(
        galat('ERR-01', 'Hanya baris manual pada B3 dan D4 yang dapat dihapus.'),
      );
    }
    const total = jumlahDeret(baris.nilai.map((n) => n.amount));

    await this.prisma.$transaction(async (trx) => {
      await trx.barisKasTahunan.delete({ where: { id: baris.id } });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'kas_tahunan.baris_dihapus',
          entity: 'annual_cash_line',
          entityId: baris.id,
          summary: `Menghapus baris kas tahunan ${year} v${dok.version}: ${
            NAMA_BAGIAN[baris.section as BagianManual]
          } — ${baris.label} (total ${formatRupiah(total.toNumber())})${tandaBerlaku(dok.status)}`,
          before: {
            bagian: baris.section,
            label: baris.label,
            total: total.toFixed(2),
            jadwal: baris.nilai.map((n) => ({ bulan: n.month, nilai: n.amount.toFixed(2) })),
          },
        },
        trx,
      );
    });
    return { dihapus: baris.id };
  }
}
