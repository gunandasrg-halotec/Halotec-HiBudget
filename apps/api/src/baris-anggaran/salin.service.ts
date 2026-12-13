/**
 * API-16 `POST /annual/:year/copy-from` — titik awal penyusunan dari anggaran atau realisasi
 * tahun lalu (US-25, FR-12).
 *
 * Seluruh baris laba rugi dokumen tahun ini **ditimpa** (setelah konfirmasi di layar dan
 * `timpa: true` di API) dengan nilai sumber, lalu dicatat di Log Audit. Hanya akun COA yang
 * aktif dan bukan kelompok yang disalin (BR-04); akun lain dilewati dan disebutkan.
 *
 * - `anggaran`: baris dokumen tahun lalu yang dipakai (berlaku, selain itu versi terbaru),
 *   termasuk kategori pendapatan.
 * - `realisasi`: salinan realisasi Jurnal per akun × bulan (ENT-27). Realisasi tidak memiliki
 *   kategori pendapatan, sehingga pendapatan ditaruh pada kategori **Berkontrak** — lihat
 *   `DOCS/issues/2026-12-13_pertanyaan-po-sprint-3.md`.
 *
 * CAPEX dan nilai proyek tidak disalin: keduanya melekat pada item/proyek tahun berjalan.
 */
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  JENIS_LABA_RUGI,
  penyusunUtama,
  type JenisAkun,
  type KategoriPendapatan,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';
import { galat } from '../galat.js';
import type { Aktor } from './baris-anggaran.service.js';

export type SumberSalin = 'anggaran' | 'realisasi';

/** Kategori untuk realisasi pendapatan, yang tidak berkategori di Jurnal. */
export const KATEGORI_REALISASI: KategoriPendapatan = 'contracted';

export interface HasilSalin {
  sumber: SumberSalin;
  dariTahun: number;
  akun: number;
  baris: number;
  total: string;
  dilewati: string[];
}

interface BarisSalin {
  accountId: string;
  category: KategoriPendapatan | null;
  month: number;
  amount: Prisma.Decimal;
}

const NOL = new Prisma.Decimal(0);

@Injectable()
export class SalinAnggaranService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly anggaran: AnggaranTahunanService,
  ) {}

  async salin(year: number, sumber: SumberSalin, aktor: Aktor): Promise<HasilSalin> {
    if (!penyusunUtama(aktor.peran, aktor.super)) {
      throw new ForbiddenException(
        galat('ERR-02', 'Hanya Asisten Manajer Finance yang dapat menyalin anggaran.'),
      );
    }
    const { dok } = await this.anggaran.dokumen(year);
    const dariTahun = year - 1;
    const lalu = await this.prisma.tahunAnggaran.findUnique({ where: { year: dariTahun } });
    if (!lalu) {
      throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${dariTahun} tidak ada.`));
    }

    const mentah =
      sumber === 'anggaran'
        ? await this.dariAnggaran(dariTahun)
        : await this.dariRealisasi(lalu.id);
    const idAkun = [...new Set(mentah.map((b) => b.accountId))];
    const akun = await this.prisma.akun.findMany({ where: { id: { in: idAkun } } });
    const sah = new Set(
      akun
        .filter((a) => a.isActive && !a.isGroup && JENIS_LABA_RUGI.includes(a.type as JenisAkun))
        .map((a) => a.id),
    );
    const dilewati = akun
      .filter((a) => !sah.has(a.id))
      .map((a) => a.code)
      .sort();
    const jenis = new Map(akun.map((a) => [a.id, a.type]));
    const baris = mentah
      .filter((b) => sah.has(b.accountId))
      .map((b) => ({
        ...b,
        category: jenis.get(b.accountId) === 'revenue' ? (b.category ?? KATEGORI_REALISASI) : null,
      }));
    if (baris.length === 0) {
      throw new NotFoundException(
        galat(
          'ERR-04',
          sumber === 'anggaran'
            ? `Anggaran tahunan ${dariTahun} tidak memiliki nilai untuk disalin.`
            : `Belum ada realisasi ${dariTahun} dari Jurnal untuk disalin.`,
        ),
      );
    }
    // Gabungkan baris kembar (mis. dua kategori kosong pada akun yang sama).
    const gabung = new Map<string, BarisSalin>();
    for (const b of baris) {
      const k = `${b.accountId}|${b.category ?? ''}|${b.month}`;
      const ada = gabung.get(k);
      gabung.set(k, ada ? { ...ada, amount: ada.amount.add(b.amount) } : b);
    }
    const akhir = [...gabung.values()];
    const total = akhir.reduce((s, b) => s.add(b.amount), NOL);

    await this.prisma.$transaction(async (trx) => {
      const lama = await trx.barisAnggaranTahunan.aggregate({
        where: { annualBudgetId: dok.id },
        _sum: { amount: true },
        _count: true,
      });
      await trx.barisAnggaranTahunan.deleteMany({ where: { annualBudgetId: dok.id } });
      await trx.barisAnggaranTahunan.createMany({
        data: akhir.map((b) => ({ ...b, annualBudgetId: dok.id, updatedBy: aktor.id })),
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAktor,
          action: 'anggaran_tahunan.disalin',
          entity: 'annual_budget',
          entityId: dok.id,
          summary:
            `Menyalin ${sumber === 'anggaran' ? 'anggaran' : 'realisasi'} ${dariTahun} ke ` +
            `anggaran tahunan ${year} v${dok.version}: ${sah.size} akun, nilai lama ditimpa` +
            tandaBerlaku(dok.status),
          before: { baris: lama._count, total: (lama._sum.amount ?? NOL).toFixed(2) },
          after: {
            sumber,
            dariTahun,
            akun: sah.size,
            baris: akhir.length,
            total: total.toFixed(2),
            dilewati,
          },
        },
        trx,
      );
    });

    return {
      sumber,
      dariTahun,
      akun: sah.size,
      baris: akhir.length,
      total: total.toFixed(2),
      dilewati,
    };
  }

  private async dariAnggaran(dariTahun: number): Promise<BarisSalin[]> {
    const { dok } = await this.anggaran.dokumen(dariTahun);
    const baris = await this.prisma.barisAnggaranTahunan.findMany({
      where: { annualBudgetId: dok.id },
    });
    return baris.map((b) => ({
      accountId: b.accountId,
      category: b.category as KategoriPendapatan | null,
      month: b.month,
      amount: b.amount,
    }));
  }

  private async dariRealisasi(fiscalYearId: string): Promise<BarisSalin[]> {
    const baris = await this.prisma.realisasiAkunBulan.findMany({ where: { fiscalYearId } });
    return baris.map((b) => ({
      accountId: b.accountId,
      category: null,
      month: b.month,
      amount: b.amount,
    }));
  }
}
