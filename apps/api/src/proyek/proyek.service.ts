/**
 * Master proyek & kategori pendapatan (US-15, API-07, ENT-07, ENT-08, FR-03, FR-04, K-26).
 *
 * Kategori melekat pada pasangan proyek × tahun anggaran (ENT-08), sehingga proyek yang
 * sama dapat berstatus Leads pada 2027 dan Berkontrak pada 2028. Proyek tanpa produk Jurnal
 * diperbolehkan (K-16); tautannya diisi setelah kontrak terbit (BR-10).
 */
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NAMA_KATEGORI, kodeProyek, tahunAktif, type KategoriPendapatan } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';

export interface Aktor {
  id: string;
  peran: string | null;
}

export interface RingkasanProyek {
  id: string;
  code: string;
  name: string;
  startYear: number;
  jurnalProductName: string | null;
  akun: { id: string; code: string; name: string };
  category: KategoriPendapatan;
}

export interface DaftarProyek {
  tahun: number | null;
  proyek: RingkasanProyek[];
}

type Klien = Prisma.TransactionClient | PrismaService;

@Injectable()
export class ProyekService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Tahun yang diminta, atau tahun aktif (US-13). */
  async tahunDari(year?: number): Promise<{ id: string; year: number } | null> {
    if (year !== undefined) {
      return this.prisma.tahunAnggaran.findUnique({
        where: { year },
        select: { id: true, year: true },
      });
    }
    const semua = await this.prisma.tahunAnggaran.findMany({
      select: { id: true, year: true, status: true },
    });
    const aktif = tahunAktif(semua);
    return semua.find((t) => t.year === aktif) ?? null;
  }

  async daftar(year?: number): Promise<DaftarProyek> {
    const tahun = await this.tahunDari(year);
    if (!tahun) return { tahun: year ?? null, proyek: [] };
    const baris = await this.prisma.proyekTahun.findMany({
      where: { fiscalYearId: tahun.id },
      include: { proyek: { include: { akunPendapatan: true } } },
      orderBy: { proyek: { code: 'asc' } },
    });
    return {
      tahun: tahun.year,
      proyek: baris.map((b) => ({
        id: b.proyek.id,
        code: b.proyek.code,
        name: b.proyek.name,
        startYear: b.proyek.startYear,
        jurnalProductName: b.proyek.jurnalProductName,
        akun: {
          id: b.proyek.akunPendapatan.id,
          code: b.proyek.akunPendapatan.code,
          name: b.proyek.akunPendapatan.name,
        },
        category: b.category,
      })),
    };
  }

  private async pastikanAkunPendapatan(klien: Klien, id: string): Promise<void> {
    const akun = await klien.akun.findUnique({ where: { id } });
    if (!akun || akun.type !== 'revenue' || akun.isGroup) {
      throw new UnprocessableEntityException(
        galat('ERR-04', 'Akun proyek harus akun pendapatan di COA (bukan kelompok).'),
      );
    }
  }

  private async tahunWajib(klien: Klien, year: number) {
    const tahun = await klien.tahunAnggaran.findUnique({ where: { year } });
    if (!tahun) throw new NotFoundException(galat('ERR-04', `Tahun anggaran ${year} tidak ada.`));
    return tahun;
  }

  async tambah(
    masukan: {
      year: number;
      name: string;
      category: KategoriPendapatan;
      revenueAccountId: string;
      jurnalProductName?: string | null;
    },
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const id = await this.prisma.$transaction(async (trx) => {
      const tahun = await this.tahunWajib(trx, masukan.year);
      await this.pastikanAkunPendapatan(trx, masukan.revenueAccountId);

      const awalan = kodeProyek(masukan.year, 0).slice(0, -2);
      const sudah = await trx.proyek.count({ where: { code: { startsWith: awalan } } });
      const proyek = await trx.proyek.create({
        data: {
          code: kodeProyek(masukan.year, sudah + 1),
          name: masukan.name,
          startYear: masukan.year,
          jurnalProductName: masukan.jurnalProductName ?? null,
          revenueAccountId: masukan.revenueAccountId,
          createdBy: aktor.id,
          updatedBy: aktor.id,
          perTahun: {
            create: { fiscalYearId: tahun.id, category: masukan.category, updatedBy: aktor.id },
          },
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.ditambah',
          entity: 'project',
          entityId: proyek.id,
          summary: `Menambah proyek ${proyek.code} ${proyek.name} (${NAMA_KATEGORI[masukan.category]} ${masukan.year})`,
          after: {
            code: proyek.code,
            name: proyek.name,
            category: masukan.category,
            year: masukan.year,
            jurnalProductName: proyek.jurnalProductName,
          },
        },
        trx,
      );
      return proyek.id;
    });
    return this.satu(id, masukan.year);
  }

  async ubah(
    id: string,
    perubahan: { name?: string; revenueAccountId?: string; jurnalProductName?: string | null },
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const lama = await this.prisma.proyek.findUnique({ where: { id } });
    if (!lama) throw new NotFoundException(galat('ERR-04', 'Proyek tidak ditemukan.'));

    await this.prisma.$transaction(async (trx) => {
      if (perubahan.revenueAccountId)
        await this.pastikanAkunPendapatan(trx, perubahan.revenueAccountId);
      const baru = await trx.proyek.update({
        where: { id },
        data: {
          ...(perubahan.name !== undefined ? { name: perubahan.name } : {}),
          ...(perubahan.revenueAccountId ? { revenueAccountId: perubahan.revenueAccountId } : {}),
          ...(perubahan.jurnalProductName !== undefined
            ? { jurnalProductName: perubahan.jurnalProductName }
            : {}),
          updatedBy: aktor.id,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.diubah',
          entity: 'project',
          entityId: id,
          summary: `Mengubah proyek ${baru.code} ${baru.name}`,
          before: {
            name: lama.name,
            revenueAccountId: lama.revenueAccountId,
            jurnalProductName: lama.jurnalProductName,
          },
          after: {
            name: baru.name,
            revenueAccountId: baru.revenueAccountId,
            jurnalProductName: baru.jurnalProductName,
          },
        },
        trx,
      );
    });
    return this.satu(id);
  }

  /** Satu proyek pada tahun tertentu (bawaan: tahun aktif). */
  async satu(id: string, year?: number): Promise<RingkasanProyek> {
    const { proyek } = await this.daftar(year);
    const hasil = proyek.find((p) => p.id === id);
    if (!hasil)
      throw new NotFoundException(galat('ERR-04', 'Proyek tidak ditemukan pada tahun itu.'));
    return hasil;
  }
}
