/**
 * Perpindahan kategori proyek (US-15, US-16, FR-04, FR-04a, BR-10, K-26).
 *
 * Nilai proyek (ENT-09) ikut berpindah kategori; rencana penjualan dokumen tahunan (ENT-15)
 * ditulis ulang dari nilai proyek dalam transaksi yang sama (US-86). Perpindahan ke atau dari
 * Leads menambah atau menghapus nilainya dari proyeksi.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { NAMA_KATEGORI, type KategoriPendapatan } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { NOL, bulanDari, dokumenTahun } from './nilai-proyek.js';
import { bangunUlangProyeksi } from './proyeksi.js';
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
      // US-86: rencana penjualan ditulis ulang dari nilai proyek (ke atau dari Leads termasuk).
      const proyeksi = await bangunUlangProyeksi(trx, pt.fiscalYearId, aktor.id);
      const dok = proyeksi.dokumenId && !dipindah.isZero() ? dokTahun : null;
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
              ? `; nilai proyek ${dipindah.toFixed(2)} ikut berpindah (rencana penjualan akun ${akun} diproyeksikan ulang)` +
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
