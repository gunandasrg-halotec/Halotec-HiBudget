/**
 * Daftar akun (COA) — US-14, API-06, ENT-05, FR-02, FR-05a, FR-06a.
 *
 * Akun adalah salinan COA Mekari Jurnal dan **hanya-baca** di HiBudget (BR-04): tidak ada
 * titik akhir yang membuat, mengganti nama, atau menghapus akun. Satu-satunya kolom yang
 * dipelihara HiBudget adalah `location` (Medan/Jakarta/Bersama), yang menegakkan cakupan
 * Staff Finance (K-15, K-29, SRS-S05).
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  JENIS_LABA_RUGI,
  JENIS_PER_BAGIAN,
  NAMA_LOKASI_AKUN,
  type BagianAkun,
  type JenisAkun,
  type KodeLokasiAkun,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { AkunTeranggarkan } from './akun-teranggarkan.js';

export interface Aktor {
  id: string;
  peran: string | null;
}

export interface RingkasanAkun {
  id: string;
  code: string;
  name: string;
  type: JenisAkun;
  kelompok: { code: string; name: string } | null;
  location: KodeLokasiAkun;
  isActive: boolean;
  /** FR-06a — akun belum punya baris pada anggaran tahunan tahun aktif. */
  belumDianggarkan: boolean;
}

export interface DaftarAkun {
  /** Waktu salinan COA terakhir ditarik dari Jurnal. */
  sinkronTerakhir: string | null;
  akun: RingkasanAkun[];
}

export interface SaringanAkun {
  section?: BagianAkun;
  unbudgeted?: boolean;
  q?: string;
}

@Injectable()
export class AkunService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly teranggarkan: AkunTeranggarkan,
  ) {}

  async daftar(saringan: SaringanAkun): Promise<DaftarAkun> {
    const jenis = saringan.section ? JENIS_PER_BAGIAN[saringan.section] : JENIS_LABA_RUGI;
    const where: Prisma.AkunWhereInput = {
      isGroup: false,
      type: { in: [...jenis] },
      ...(saringan.q
        ? {
            OR: [
              { code: { contains: saringan.q, mode: 'insensitive' } },
              { name: { contains: saringan.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [baris, sinkron, ada] = await Promise.all([
      this.prisma.akun.findMany({
        where,
        orderBy: { code: 'asc' },
        include: { kelompok: { select: { code: true, name: true } } },
      }),
      this.prisma.akun.aggregate({ _max: { syncedAt: true } }),
      this.teranggarkan.kodeAkun(),
    ]);

    const akun = baris
      .map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        type: a.type as JenisAkun,
        kelompok: a.kelompok,
        location: a.location as KodeLokasiAkun,
        isActive: a.isActive,
        belumDianggarkan: ada !== null && !ada.has(a.id),
      }))
      .filter(
        (a) => saringan.unbudgeted === undefined || a.belumDianggarkan === saringan.unbudgeted,
      );

    return { sinkronTerakhir: sinkron._max.syncedAt?.toISOString() ?? null, akun };
  }

  /** PATCH /accounts/:id/location — FR-05a. Cakupan sudah diperiksa `PenjagaCakupan`. */
  async ubahLokasi(id: string, lokasi: KodeLokasiAkun, aktor: Aktor): Promise<RingkasanAkun> {
    const lama = await this.prisma.akun.findUnique({ where: { id } });
    if (!lama) throw new NotFoundException(galat('ERR-04', 'Akun tidak ditemukan.'));

    if (lama.location !== lokasi) {
      await this.prisma.$transaction(async (trx) => {
        await trx.akun.update({ where: { id }, data: { location: lokasi, updatedBy: aktor.id } });
        await this.audit.catat(
          {
            actorUserId: aktor.id,
            actorRole: aktor.peran,
            action: 'akun.lokasi_diubah',
            entity: 'account',
            entityId: id,
            summary:
              `Mengubah lokasi akun ${lama.code} ${lama.name}: ` +
              `${NAMA_LOKASI_AKUN[lama.location as KodeLokasiAkun]} → ${NAMA_LOKASI_AKUN[lokasi]}`,
            before: { location: lama.location },
            after: { location: lokasi },
          },
          trx,
        );
      });
    }

    const { akun } = await this.daftar({ q: lama.code });
    return akun.find((a) => a.id === id)!;
  }
}
