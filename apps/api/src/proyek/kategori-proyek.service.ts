/**
 * Perpindahan kategori proyek (US-15, US-16, FR-04, FR-04a, BR-10, K-26).
 *
 * Nilai anggaran proyek (ENT-09) dipindahkan dari kategori lama ke kategori baru pada akun
 * pendapatan proyek, bulan per bulan, di dokumen anggaran tahunan (ENT-15) — dalam transaksi
 * yang sama dengan perubahan kategori. Total anggaran pendapatan tidak berubah (BR-11).
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { NAMA_KATEGORI, type KategoriPendapatan } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { NOL, bulanDari, dokumenTahun, tambahNilaiPendapatan } from './nilai-proyek.js';
import { ProyekService, type Aktor, type RingkasanProyek } from './proyek.service.js';
import { pastikanDapatDisunting, tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';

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
        include: { proyek: { include: { akunPendapatan: true } }, anggaran: true },
      });
      if (!pt) {
        throw new NotFoundException(galat('ERR-04', `Proyek tidak terdaftar pada tahun ${year}.`));
      }
      if (pt.category === kategori) return;
      // US-27: kategori menentukan rincian pendapatan (K-26); tidak berubah selama dokumen
      // tahunan diajukan atau ditutup (BR-02).
      const dokTahun = await dokumenTahun(trx, pt.fiscalYearId);
      if (dokTahun) pastikanDapatDisunting(dokTahun, year);

      await trx.proyekTahun.update({
        where: { id: pt.id },
        data: { category: kategori, updatedBy: aktor.id },
      });

      const bulan = bulanDari(pt.anggaran);
      const dipindah = bulan.reduce((s, v) => s.add(v), NOL);
      const dok = dipindah.isZero() ? null : dokTahun;
      if (dok) {
        for (const [i, nilai] of bulan.entries()) {
          if (nilai.isZero()) continue;
          const dasar = { annualBudgetId: dok.id, accountId: pt.proyek.revenueAccountId };
          const umum = { ...dasar, month: i + 1, oleh: aktor.id };
          await tambahNilaiPendapatan(trx, {
            ...umum,
            category: pt.category,
            selisih: nilai.neg(),
          });
          await tambahNilaiPendapatan(trx, { ...umum, category: kategori, selisih: nilai });
        }
      }
      const akun = pt.proyek.akunPendapatan.code;
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.kategori_diubah',
          entity: 'project',
          entityId: id,
          summary:
            `Memindahkan ${pt.proyek.code} ${pt.proyek.name} ${year}: ` +
            `${NAMA_KATEGORI[pt.category]} → ${NAMA_KATEGORI[kategori]}` +
            (dok
              ? `; anggaran pendapatan ${dipindah.toFixed(2)} ikut dipindahkan pada akun ${akun}` +
                tandaBerlaku(dok.status)
              : ''),
          before: { year, category: pt.category },
          after: {
            year,
            category: kategori,
            nilaiDipindah: dok ? dipindah.toFixed(2) : '0.00',
            akun,
          },
        },
        trx,
      );
    });
    return this.proyek.satu(id, year);
  }
}
