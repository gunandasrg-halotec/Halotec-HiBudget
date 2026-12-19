/**
 * Master proyek & kategori penjualan (US-15, API-07, ENT-07, ENT-08, FR-03, FR-04, K-26).
 *
 * Kategori melekat pada pasangan proyek × tahun anggaran (ENT-08), sehingga proyek yang
 * sama dapat berstatus Leads pada 2027 dan Berkontrak pada 2028. Proyek tanpa produk Jurnal
 * diperbolehkan (K-16); tautannya diisi setelah kontrak terbit (BR-10).
 */
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BULAN_PENDEK,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  kodeProyek,
  tahunAktif,
  type KategoriPendapatan,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { NOL, bulanDari, dokumenTahun } from './nilai-proyek.js';
import { bangunUlangProyeksi } from './proyeksi.js';
import { hitungPencapaian, type Pencapaian } from './pencapaian.js';
import { pastikanDapatDisunting, tandaBerlaku } from '../anggaran-tahunan/penyesuaian.js';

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
  /** Nilai anggaran proyek Januari–Desember pada tahun itu (ENT-09, string desimal). */
  bulan: string[];
  nilai: string;
}

/** Ringkasan per kategori (mockup `P.proyek`, FR-04a). */
export interface RingkasanKategori {
  category: KategoriPendapatan;
  jumlahProyek: number;
  /** Jumlah nilai proyek terdaftar (bukan target; US-89). */
  nilaiProyek: string;
}

export interface DaftarProyek {
  tahun: number | null;
  /** US-88 — Target Penjualan tahun itu (tanpa PPN); `null` = belum diisi. */
  target: string | null;
  /** US-88 A — pencapaian nilai proyek bertingkat terhadap target. */
  pencapaian: Pencapaian;
  proyek: RingkasanProyek[];
  ringkasan: RingkasanKategori[];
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
    if (!tahun) {
      return {
        tahun: year ?? null,
        target: null,
        pencapaian: hitungPencapaian(null, {}),
        proyek: [],
        ringkasan: [],
      };
    }
    const baris = await this.prisma.proyekTahun.findMany({
      where: { fiscalYearId: tahun.id },
      include: { proyek: { include: { akunPendapatan: true } }, anggaran: true },
      orderBy: { proyek: { code: 'asc' } },
    });
    const dok = await dokumenTahun(this.prisma, tahun.id);
    const nilaiKategori = Object.fromEntries(
      KATEGORI_PENDAPATAN.map((k) => [
        k,
        baris
          .filter((b) => b.category === k)
          .flatMap((b) => b.anggaran)
          .reduce((s, a) => s.add(a.amount), NOL),
      ]),
    ) as Record<KategoriPendapatan, Prisma.Decimal>;
    const pencapaian = hitungPencapaian(dok?.salesTarget ?? null, nilaiKategori);
    const ringkasan = KATEGORI_PENDAPATAN.map((k) => {
      const milik = baris.filter((b) => b.category === k);
      const nilaiProyek = milik.flatMap((b) => b.anggaran).reduce((s, a) => s.add(a.amount), NOL);
      return {
        category: k,
        jumlahProyek: milik.length,
        nilaiProyek: nilaiProyek.toFixed(2),
      };
    });
    return {
      tahun: tahun.year,
      target: pencapaian.target,
      pencapaian,
      ringkasan,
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
        bulan: bulanDari(b.anggaran).map((v) => v.toFixed(2)),
        nilai: b.anggaran.reduce((s, a) => s.add(a.amount), NOL).toFixed(2),
      })),
    };
  }

  private async pastikanAkunPendapatan(klien: Klien, id: string): Promise<void> {
    const akun = await klien.akun.findUnique({ where: { id } });
    if (!akun || akun.type !== 'revenue' || akun.isGroup) {
      throw new UnprocessableEntityException(
        galat('ERR-04', 'Akun proyek harus akun penjualan di COA (bukan kelompok).'),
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
      /** US-89 — nilai proyek per bulan; kosong = 0. */
      bulan?: string[];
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
        include: { perTahun: true },
      });
      const nilaiAwal = (masukan.bulan ?? []).map((v) => new Prisma.Decimal(v));
      if (nilaiAwal.some((v) => !v.isZero())) {
        const pt = proyek.perTahun[0]!;
        await trx.barisAnggaranProyek.createMany({
          data: nilaiAwal.map((amount, i) => ({
            projectYearId: pt.id,
            month: i + 1,
            amount,
            updatedBy: aktor.id,
          })),
        });
      }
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
            nilaiProyek: nilaiAwal.reduce((t, v) => t.add(v), NOL).toFixed(2),
          },
        },
        trx,
      );
      await bangunUlangProyeksi(trx, tahun.id, aktor.id);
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
      // US-86: akun baru memindahkan nilai proyek ke akun itu; hanya dokumen yang masih dapat
      // disunting yang ditulis ulang, versi terkunci tetap seperti saat dibuat.
      if (perubahan.revenueAccountId && perubahan.revenueAccountId !== lama.revenueAccountId) {
        const tahunProyek = await trx.proyekTahun.findMany({
          where: { projectId: id },
          select: { fiscalYearId: true },
        });
        for (const t of tahunProyek) await bangunUlangProyeksi(trx, t.fiscalYearId, aktor.id);
      }
    });
    return this.satu(id);
  }

  /**
   * Mengisi nilai proyek per bulan (ENT-09). Nilai ini sumber rencana penjualan bulanan
   * (US-86): proyeksinya ditulis ulang pada transaksi yang sama. Hanya selama dokumen tahunan
   * dapat disunting (BR-02).
   */
  async isiNilai(
    id: string,
    year: number,
    bulan: string[],
    aktor: Aktor,
  ): Promise<RingkasanProyek> {
    const tahun = await this.tahunWajib(this.prisma, year);
    const pt = await this.prisma.proyekTahun.findUnique({
      where: { projectId_fiscalYearId: { projectId: id, fiscalYearId: tahun.id } },
      include: { proyek: true, anggaran: true },
    });
    if (!pt) {
      throw new NotFoundException(galat('ERR-04', `Proyek tidak terdaftar pada tahun ${year}.`));
    }
    const dok = await dokumenTahun(this.prisma, tahun.id);
    if (dok) pastikanDapatDisunting(dok, year);
    const lama = bulanDari(pt.anggaran);
    const baru = bulan.map((v) => new Prisma.Decimal(v));
    const total = (d: Prisma.Decimal[]) => d.reduce((s, v) => s.add(v), NOL).toFixed(2);
    await this.prisma.$transaction(async (trx) => {
      for (let i = 0; i < 12; i++) {
        await trx.barisAnggaranProyek.upsert({
          where: { projectYearId_month: { projectYearId: pt.id, month: i + 1 } },
          create: { projectYearId: pt.id, month: i + 1, amount: baru[i]!, updatedBy: aktor.id },
          update: { amount: baru[i]!, updatedBy: aktor.id },
        });
      }
      // US-86: rencana penjualan ditulis ulang dari nilai proyek (transaksi yang sama).
      await bangunUlangProyeksi(trx, tahun.id, aktor.id);
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'proyek.nilai_diubah',
          entity: 'project',
          entityId: id,
          summary: `Mengubah nilai proyek ${pt.proyek.code} ${year}: ${total(lama)} → ${total(baru)}${dok ? tandaBerlaku(dok.status) : ''}`,
          before: Object.fromEntries(lama.map((v, i) => [BULAN_PENDEK[i]!, v.toFixed(2)])),
          after: Object.fromEntries(baru.map((v, i) => [BULAN_PENDEK[i]!, v.toFixed(2)])),
        },
        trx,
      );
    });
    return this.satu(id, year);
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
