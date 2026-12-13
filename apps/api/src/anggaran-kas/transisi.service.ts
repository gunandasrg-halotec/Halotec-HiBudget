/**
 * Transisi status anggaran kas bulanan (API-25, FR-23a, FR-25, FR-26, FR-27, FR-28, K-12).
 *
 * US-30: **ajukan** (draf → diajukan), **setujui** paralel — GAF Manajer mengisi kursi GAF,
 * Direktur kursi Direktur, dalam urutan apa pun; dokumen `disetujui` hanya bila kedua kursi
 * terisi (K-12) — dan **tolak** (diajukan → draf, kedua persetujuan dihapus, alasan wajib).
 *
 * US-31: **tutup** — disetujui → ditutup oleh GAF Manajer **atau** Direktur, salah satu
 * cukup (FR-23c, K-20, K-21); catatan penutupan opsional disimpan di log audit (ENT-20
 * tidak memiliki kolom catatan). Ditutup mengunci dokumen (BR-21).
 *
 * US-32: **buka kembali** — ditutup → disetujui, hanya Direktur (`buka_kembali_dokumen`,
 * FR-23c, K-20, K-31); alasan wajib disimpan di ENT-20 `reopened_reason` dan log audit.
 * `closedAt/By` dikosongkan; riwayat penutupan tetap di log audit (`anggaran_kas.tutup`).
 *
 * Setiap pembaruan bersyarat pada keadaan yang dibaca, sehingga dua keputusan bersamaan
 * tidak sama-sama lolos; audit dan baris `approval` ditulis dalam transaksi yang sama, dan
 * notifikasi dikirim sesudahnya (kegagalan kirim tidak menggagalkan transisi).
 */
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import {
  kursiKas,
  sebutanAnggaranKas,
  type KodePeran,
  type KursiKas,
  type StatusAnggaranKas,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { PEMBERITAHU_STATUS, type PemberitahuStatus } from '../notifikasi/pemberitahu.js';
import { penggunaBerperan } from '../persetujuan/penerima.js';
import { AnggaranKasService } from './anggaran-kas.service.js';

export interface AktorKas {
  id: string;
  peran: KodePeran[];
  super: boolean;
  /** Peran yang dicatat di audit (`peranAktor`). */
  peranAudit: KodePeran | null;
}

const NAMA_KURSI: Record<KursiKas, string> = { gaf: 'GAF Manajer', dir: 'Direktur' };

@Injectable()
export class TransisiKasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly anggaran: AnggaranKasService,
    private readonly audit: AuditService,
    @Inject(PEMBERITAHU_STATUS) private readonly pemberitahu: PemberitahuStatus,
  ) {}

  /** Mengajukan dokumen draf untuk persetujuan paralel (FR-25). */
  async ajukan(year: number, month: number, aktor: AktorKas): Promise<void> {
    const dok = await this.anggaran.dokumen(year, month);
    const sebutan = sebutanAnggaranKas(year, month);

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranKasBulanan.updateMany({
        where: { id: dok.id, status: 'draf' },
        data: {
          status: 'diajukan',
          submittedAt: new Date(),
          submittedBy: aktor.id,
          approvedGafAt: null,
          approvedGafBy: null,
          approvedDirAt: null,
          approvedDirBy: null,
          updatedBy: aktor.id,
        },
      });
      if (hasil.count === 0) {
        throw new ConflictException(
          galat('ERR-03', `${sebutan} berstatus ${dok.status}; hanya draf yang dapat diajukan.`),
        );
      }
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.ajukan',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Mengajukan ${sebutan} — menunggu GAF Manajer dan Direktur (paralel)`,
          before: { status: dok.status },
          after: { status: 'diajukan' },
        },
        tx,
      );
    });

    await this.pemberitahu.beritahu({
      peristiwa: 'diajukan',
      docType: 'monthly_cash',
      docId: dok.id,
      sebutan,
      tautan: 'setuju',
      kepada: await penggunaBerperan(this.prisma, ['gaf', 'dir']),
      oleh: aktor.id,
      keterangan: 'Persetujuan paralel GAF Manajer dan Direktur',
    });
  }

  /** Mengisi kursi penyetuju milik aktor; disetujui bila kedua kursi terisi (K-12). */
  async setujui(year: number, month: number, aktor: AktorKas): Promise<void> {
    const dok = await this.anggaran.dokumen(year, month);
    const sebutan = sebutanAnggaranKas(year, month);
    const kursi = this.kursi(dok, aktor, sebutan);
    const sekarang = new Date();

    const statusAkhir = await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranKasBulanan.updateMany({
        where:
          kursi === 'gaf'
            ? { id: dok.id, status: 'diajukan', approvedGafAt: null }
            : { id: dok.id, status: 'diajukan', approvedDirAt: null },
        data:
          kursi === 'gaf'
            ? { approvedGafAt: sekarang, approvedGafBy: aktor.id, updatedBy: aktor.id }
            : { approvedDirAt: sekarang, approvedDirBy: aktor.id, updatedBy: aktor.id },
      });
      if (hasil.count === 0) throw this.sudahBerubah(sebutan);

      // Baris dokumen sudah terkunci oleh pembaruan di atas, sehingga keputusan kursi lain
      // yang bersamaan sudah terlihat di sini bila ia lebih dulu selesai.
      const lengkap = await tx.anggaranKasBulanan.updateMany({
        where: {
          id: dok.id,
          status: 'diajukan',
          approvedGafAt: { not: null },
          approvedDirAt: { not: null },
        },
        data: { status: 'disetujui' },
      });
      const status: StatusAnggaranKas = lengkap.count > 0 ? 'disetujui' : 'diajukan';

      await tx.persetujuan.create({
        data: {
          docType: 'monthly_cash',
          docId: dok.id,
          roleCode: kursi,
          decision: 'setuju',
          decidedBy: aktor.id,
          decidedAt: sekarang,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.setujui',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary:
            `Menyetujui ${sebutan} (${NAMA_KURSI[kursi]})` +
            (status === 'disetujui' ? ' → Disetujui' : ''),
          before: { status: 'diajukan' },
          after: { status, kursi },
        },
        tx,
      );
      return status;
    });

    if (statusAkhir === 'disetujui' && dok.submittedBy) {
      await this.pemberitahu.beritahu({
        peristiwa: 'disetujui',
        docType: 'monthly_cash',
        docId: dok.id,
        sebutan,
        tautan: 'setuju',
        kepada: [dok.submittedBy],
        oleh: aktor.id,
        keterangan: 'Disetujui GAF Manajer dan Direktur',
      });
    }
  }

  /** Mengembalikan dokumen ke penyusun dengan alasan; kedua persetujuan dihapus (FR-26). */
  async tolak(year: number, month: number, aktor: AktorKas, alasan: string): Promise<void> {
    const dok = await this.anggaran.dokumen(year, month);
    const sebutan = sebutanAnggaranKas(year, month);
    const kursi = this.kursi(dok, aktor, sebutan);
    const sekarang = new Date();

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranKasBulanan.updateMany({
        where:
          kursi === 'gaf'
            ? { id: dok.id, status: 'diajukan', approvedGafAt: null }
            : { id: dok.id, status: 'diajukan', approvedDirAt: null },
        data: {
          status: 'draf',
          approvedGafAt: null,
          approvedGafBy: null,
          approvedDirAt: null,
          approvedDirBy: null,
          updatedBy: aktor.id,
        },
      });
      if (hasil.count === 0) throw this.sudahBerubah(sebutan);

      await tx.persetujuan.create({
        data: {
          docType: 'monthly_cash',
          docId: dok.id,
          roleCode: kursi,
          decision: 'tolak',
          reason: alasan,
          decidedBy: aktor.id,
          decidedAt: sekarang,
        },
      });
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.tolak',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Menolak ${sebutan}: ${alasan}`,
          before: {
            status: 'diajukan',
            approvedGaf: dok.approvedGafAt !== null,
            approvedDir: dok.approvedDirAt !== null,
          },
          after: { status: 'draf', kursi, alasan },
        },
        tx,
      );
    });

    if (dok.submittedBy) {
      await this.pemberitahu.beritahu({
        peristiwa: 'ditolak',
        docType: 'monthly_cash',
        docId: dok.id,
        sebutan,
        tautan: 'kas',
        kepada: [dok.submittedBy],
        oleh: aktor.id,
        keterangan: alasan,
      });
    }
  }

  /** US-31 — menutup dokumen disetujui (FR-23c, BR-21, K-20, K-21). */
  async tutup(year: number, month: number, aktor: AktorKas, catatan: string | null): Promise<void> {
    const dok = await this.anggaran.dokumen(year, month);
    const sebutan = sebutanAnggaranKas(year, month);

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranKasBulanan.updateMany({
        where: { id: dok.id, status: 'disetujui' },
        data: {
          status: 'ditutup',
          closedAt: new Date(),
          closedBy: aktor.id,
          updatedBy: aktor.id,
        },
      });
      if (hasil.count === 0) {
        throw new ConflictException(
          galat(
            'ERR-03',
            `${sebutan} berstatus ${dok.status}; hanya dokumen disetujui yang dapat ditutup.`,
          ),
        );
      }
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.tutup',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Menutup ${sebutan}${catatan ? `: ${catatan}` : ''}`,
          before: { status: dok.status },
          after: { status: 'ditutup', catatan },
        },
        tx,
      );
    });

    // FR-28: penyusun dan penyetuju lain diberi tahu; pelaku disaring pemberitahu.
    await this.pemberitahu.beritahu({
      peristiwa: 'ditutup',
      docType: 'monthly_cash',
      docId: dok.id,
      sebutan,
      tautan: 'kas',
      kepada: await penggunaBerperan(this.prisma, ['amf', 'gaf', 'dir']),
      oleh: aktor.id,
      keterangan: catatan ?? 'Ditutup dan terkunci.',
    });
  }

  /** US-32 — membuka kembali dokumen yang ditutup menjadi disetujui (FR-23c, K-20). */
  async bukaKembali(year: number, month: number, aktor: AktorKas, alasan: string): Promise<void> {
    const dok = await this.anggaran.dokumen(year, month);
    const sebutan = sebutanAnggaranKas(year, month);

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranKasBulanan.updateMany({
        where: { id: dok.id, status: 'ditutup' },
        data: {
          status: 'disetujui',
          reopenedReason: alasan,
          closedAt: null,
          closedBy: null,
          updatedBy: aktor.id,
        },
      });
      if (hasil.count === 0) {
        throw new ConflictException(
          galat(
            'ERR-03',
            `${sebutan} berstatus ${dok.status}; hanya dokumen ditutup yang dapat dibuka kembali.`,
          ),
        );
      }
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peranAudit,
          action: 'anggaran_kas.buka_kembali',
          entity: 'monthly_cash_budget',
          entityId: dok.id,
          summary: `Membuka kembali ${sebutan}: ${alasan}`,
          before: {
            status: dok.status,
            closedAt: dok.closedAt?.toISOString() ?? null,
            closedBy: dok.closedBy,
          },
          after: { status: 'disetujui', alasan },
        },
        tx,
      );
    });

    // FR-28: penyusun dan GAF Manajer diberi tahu; pelaku disaring pemberitahu.
    await this.pemberitahu.beritahu({
      peristiwa: 'dibuka',
      docType: 'monthly_cash',
      docId: dok.id,
      sebutan,
      tautan: 'kas',
      kepada: await penggunaBerperan(this.prisma, ['amf', 'gaf']),
      oleh: aktor.id,
      keterangan: alasan,
    });
  }

  /**
   * Kursi yang diputuskan aktor. Hak `setujui_kas` sudah diperiksa penjaga (ERR-02); di
   * sini tinggal keadaan dokumen dan kursi yang masih kosong (ERR-03).
   */
  private kursi(
    dok: { status: StatusAnggaranKas; approvedGafAt: Date | null; approvedDirAt: Date | null },
    aktor: AktorKas,
    sebutan: string,
  ): KursiKas {
    if (dok.status !== 'diajukan') {
      throw new ConflictException(
        galat(
          'ERR-03',
          `${sebutan} berstatus ${dok.status}; hanya dokumen diajukan yang dapat diputuskan.`,
        ),
      );
    }
    const kursi = kursiKas(aktor.peran, aktor.super, dok.status, {
      gaf: dok.approvedGafAt !== null,
      dir: dok.approvedDirAt !== null,
    });
    if (!kursi) {
      throw new ConflictException(
        galat('ERR-03', `Keputusan Anda atas ${sebutan} sudah tercatat; menunggu penyetuju lain.`),
      );
    }
    return kursi;
  }

  private sudahBerubah(sebutan: string): ConflictException {
    return new ConflictException(
      galat('ERR-03', `${sebutan} baru saja diputuskan pengguna lain; muat ulang dokumennya.`),
    );
  }
}
