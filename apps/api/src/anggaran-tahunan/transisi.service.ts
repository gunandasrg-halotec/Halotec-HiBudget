/**
 * Transisi status anggaran tahunan (API-17, FR-14j, FR-24, FR-27, K-04, K-24).
 *
 * US-28: **ajukan** — draf → diajukan (tahap 1, menunggu GAF Manajer). Dokumen langsung
 * terkunci (BR-02) karena seluruh titik akhir nilai memeriksa keadaan dokumen, dan
 * penyetuju tahap 1 menerima notifikasi (FR-28).
 *
 * US-29: **setujui** dan **tolak** — persetujuan berjenjang GAF Manajer → Direktur (FR-24,
 * K-04, SRS-S08). Siapa yang boleh memutuskan ditentukan oleh tahap yang sedang berjalan
 * (`bolehMemutuskanTahapTahunan`): Direktur, walau Super User, tidak dapat memutuskan tahap
 * GAF Manajer. Setiap keputusan dicatat pada ENT-23 `approval` (hanya INSERT, FR-26);
 * penolakan wajib beralasan (BR-07) dan mengembalikan dokumen ke draf.
 *
 * US-31: **tutup** — berlaku → ditutup oleh GAF Manajer **atau** Direktur (FR-23c, K-21,
 * K-24); catatan penutupan opsional disimpan di log audit (ENT-14 tidak memiliki kolom
 * catatan). Setelah ditutup seluruh penyuntingan ditolak (BR-24): titik akhir nilai hanya
 * menerima draf/berlaku. Hanya Direktur yang dapat membuka kembali (US-32).
 *
 * US-32: **buka kembali** — ditutup → berlaku, hanya Direktur (kemampuan
 * `buka_kembali_dokumen`, K-24, K-31), alasan wajib disimpan di ENT-14 `reopened_reason`
 * dan di log audit. `closedAt/By` dikosongkan agar ringkasan tidak lagi tampil ditutup;
 * riwayat penutupan tetap utuh di log audit (`anggaran_tahunan.tutup`). Dokumen berlaku
 * dapat disesuaikan lagi (US-27) dan ditutup kembali.
 */
import { ConflictException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  bolehMemutuskanTahapTahunan,
  NOMOR_TAHAP_TAHUNAN,
  PERAN_TAHAP_TAHUNAN,
  statusTahunanSetelahPersetujuan,
  tahapTahunan,
  type KodePeran,
  type TahapTahunan,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { galat } from '../galat.js';
import { PEMBERITAHU_STATUS, type PemberitahuStatus } from '../notifikasi/pemberitahu.js';
import { penggunaBerperan } from '../persetujuan/penerima.js';
import { AnggaranTahunanService, selaraskanStatusTahun } from './anggaran-tahunan.service.js';

export interface AktorTransisi {
  id: string;
  /** Peran yang dicatat di audit (`peranAktor`). */
  peran: KodePeran | null;
}

/** Pelaku keputusan persetujuan: seluruh perannya diperlukan untuk memeriksa tahap. */
export interface PemutusTransisi extends AktorTransisi {
  semuaPeran: KodePeran[];
  super: boolean;
}

/** Pesan ERR-02 bagi penyetuju yang memutuskan di luar tahapnya (SRS-S08). */
const PESAN_BUKAN_TAHAP: Record<TahapTahunan, string> = {
  menunggu_gaf:
    'sedang menunggu keputusan GAF Manajer (tahap 1). Direktur dapat memutuskan setelah tahap 1 disetujui.',
  menunggu_dir:
    'sedang menunggu keputusan Direktur (tahap 2); hanya Direktur yang dapat memutuskannya.',
};

@Injectable()
export class TransisiTahunanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly anggaran: AnggaranTahunanService,
    private readonly audit: AuditService,
    @Inject(PEMBERITAHU_STATUS) private readonly pemberitahu: PemberitahuStatus,
  ) {}

  /** US-28 — mengajukan dokumen draf untuk persetujuan berjenjang. */
  async ajukan(year: number, aktor: AktorTransisi): Promise<void> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const sebutan = `Anggaran Tahunan ${year} versi ${dok.version}`;

    await this.prisma.$transaction(async (tx) => {
      // Bersyarat pada status draf agar dua pengajuan bersamaan tidak sama-sama lolos.
      const hasil = await tx.anggaranTahunan.updateMany({
        where: { id: dok.id, status: 'draf' },
        data: {
          status: 'diajukan',
          submittedAt: new Date(),
          submittedBy: aktor.id,
          // Pengajuan ulang setelah ditolak memulai alur dari tahap 1 lagi (FR-26).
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
      await selaraskanStatusTahun(tx, tahun.id, 'diajukan');
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'anggaran_tahunan.ajukan',
          entity: 'annual_budget',
          entityId: dok.id,
          summary: `Mengajukan ${sebutan} — menunggu GAF Manajer (tahap 1)`,
          before: { status: dok.status },
          after: { status: 'diajukan' },
        },
        tx,
      );
    });

    await this.pemberitahu.beritahu({
      peristiwa: 'diajukan',
      docType: 'annual',
      docId: dok.id,
      sebutan,
      tautan: 'setuju',
      kepada: await penggunaBerperan(this.prisma, ['gaf']),
      oleh: aktor.id,
      keterangan: 'Tahap 1 — menunggu keputusan GAF Manajer.',
    });
  }

  /**
   * Memastikan dokumen sedang menunggu keputusan dan pelaku berwenang di tahapnya.
   * Penjaga `@ButuhKeadaan` sudah menyaring status; pemeriksaan di sini mengulanginya
   * terhadap data terbaru dan menambahkan pemeriksaan tahap (SRS-S08).
   */
  private async siapkanKeputusan(year: number, pemutus: PemutusTransisi) {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const sebutan = `Anggaran Tahunan ${year} versi ${dok.version}`;
    const tahap = tahapTahunan(dok.status, {
      gaf: dok.approvedGafAt !== null,
      dir: dok.approvedDirAt !== null,
    });
    if (!tahap) {
      throw new ConflictException(
        galat(
          'ERR-03',
          `${sebutan} berstatus ${dok.status}; hanya dokumen yang diajukan yang dapat diputuskan.`,
        ),
      );
    }
    if (!bolehMemutuskanTahapTahunan(pemutus.semuaPeran, pemutus.super, tahap)) {
      throw new ForbiddenException(galat('ERR-02', `${sebutan} ${PESAN_BUKAN_TAHAP[tahap]}`));
    }
    return { tahun, dok, sebutan, tahap };
  }

  /** Syarat pembaruan bersyarat: dokumen masih diajukan dan masih di tahap yang sama. */
  private syaratTahap(id: string, tahap: TahapTahunan): Prisma.AnggaranTahunanWhereInput {
    return {
      id,
      status: 'diajukan',
      approvedGafAt: tahap === 'menunggu_gaf' ? null : { not: null },
    };
  }

  /** Penyusun yang mengajukan; bila tidak tercatat, seluruh Asisten Manajer Finance. */
  private async penyusun(submittedBy: string | null): Promise<string[]> {
    return submittedBy ? [submittedBy] : penggunaBerperan(this.prisma, ['amf']);
  }

  /** US-29 — menyetujui tahap yang sedang berjalan (FR-24, K-04). */
  async setujui(year: number, pemutus: PemutusTransisi): Promise<void> {
    const { tahun, dok, sebutan, tahap } = await this.siapkanKeputusan(year, pemutus);
    const statusBaru = statusTahunanSetelahPersetujuan(tahap);
    const sekarang = new Date();

    try {
      await this.prisma.$transaction(async (tx) => {
        const hasil = await tx.anggaranTahunan.updateMany({
          where: this.syaratTahap(dok.id, tahap),
          data:
            tahap === 'menunggu_gaf'
              ? { approvedGafAt: sekarang, approvedGafBy: pemutus.id, updatedBy: pemutus.id }
              : {
                  approvedDirAt: sekarang,
                  approvedDirBy: pemutus.id,
                  status: statusBaru,
                  updatedBy: pemutus.id,
                },
        });
        if (hasil.count === 0) {
          throw new ConflictException(
            galat('ERR-03', `${sebutan} baru saja diputuskan pengguna lain; muat ulang dokumen.`),
          );
        }
        if (statusBaru !== dok.status) await selaraskanStatusTahun(tx, tahun.id, statusBaru);
        await tx.persetujuan.create({
          data: {
            docType: 'annual',
            docId: dok.id,
            roleCode: PERAN_TAHAP_TAHUNAN[tahap],
            decision: 'setuju',
            decidedBy: pemutus.id,
            decidedAt: sekarang,
          },
        });
        await this.audit.catat(
          {
            actorUserId: pemutus.id,
            actorRole: pemutus.peran,
            action: 'anggaran_tahunan.setujui',
            entity: 'annual_budget',
            entityId: dok.id,
            summary:
              tahap === 'menunggu_gaf'
                ? `Menyetujui ${sebutan} (tahap 1) — diteruskan ke Direktur`
                : `Menyetujui ${sebutan} (tahap 2) → Berlaku`,
            before: { status: dok.status, tahap },
            after: { status: statusBaru },
          },
          tx,
        );
      });
    } catch (e) {
      // BR-01: hanya satu versi berlaku per tahun (indeks unik parsial).
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException(
          galat('ERR-03', `Tahun ${year} sudah memiliki versi anggaran yang berlaku (BR-01).`),
        );
      }
      throw e;
    }

    const penyusun = await this.penyusun(dok.submittedBy);
    if (tahap === 'menunggu_gaf') {
      await this.pemberitahu.beritahu({
        peristiwa: 'diajukan',
        docType: 'annual',
        docId: dok.id,
        sebutan,
        tautan: 'setuju',
        kepada: await penggunaBerperan(this.prisma, ['dir']),
        oleh: pemutus.id,
        keterangan: 'Tahap 2 — menunggu keputusan Direktur.',
      });
      await this.pemberitahu.beritahu({
        peristiwa: 'disetujui',
        docType: 'annual',
        docId: dok.id,
        sebutan,
        tautan: 'tahunan',
        kepada: penyusun,
        oleh: pemutus.id,
        keterangan: 'Tahap 1 disetujui GAF Manajer — diteruskan ke Direktur.',
      });
    } else {
      await this.pemberitahu.beritahu({
        peristiwa: 'disetujui',
        docType: 'annual',
        docId: dok.id,
        sebutan,
        tautan: 'tahunan',
        kepada: [...penyusun, ...(await penggunaBerperan(this.prisma, ['gaf']))],
        oleh: pemutus.id,
        keterangan: 'Tahap 2 disetujui Direktur — Berlaku.',
      });
    }
  }

  /**
   * US-31 — menutup dokumen berlaku (FR-23c, BR-24, K-24). Pembaruan bersyarat pada status
   * berlaku agar dua penutupan bersamaan tidak sama-sama lolos.
   */
  async tutup(year: number, aktor: AktorTransisi, catatan: string | null): Promise<void> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const sebutan = `Anggaran Tahunan ${year} versi ${dok.version}`;

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranTahunan.updateMany({
        where: { id: dok.id, status: 'berlaku' },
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
            `${sebutan} berstatus ${dok.status}; hanya dokumen berlaku yang dapat ditutup.`,
          ),
        );
      }
      await selaraskanStatusTahun(tx, tahun.id, 'ditutup');
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'anggaran_tahunan.tutup',
          entity: 'annual_budget',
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
      docType: 'annual',
      docId: dok.id,
      sebutan,
      tautan: 'tahunan',
      kepada: await penggunaBerperan(this.prisma, ['amf', 'gaf', 'dir']),
      oleh: aktor.id,
      keterangan: catatan ?? 'Ditutup dan terkunci.',
    });
  }

  /**
   * US-32 — membuka kembali dokumen yang ditutup (FR-14j, FR-23c, BR-24, K-24). Pembaruan
   * bersyarat pada status ditutup agar dua pembukaan bersamaan tidak sama-sama lolos.
   */
  async bukaKembali(year: number, aktor: AktorTransisi, alasan: string): Promise<void> {
    const { tahun, dok } = await this.anggaran.dokumen(year);
    const sebutan = `Anggaran Tahunan ${year} versi ${dok.version}`;

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranTahunan.updateMany({
        where: { id: dok.id, status: 'ditutup' },
        data: {
          status: 'berlaku',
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
      await selaraskanStatusTahun(tx, tahun.id, 'berlaku');
      await this.audit.catat(
        {
          actorUserId: aktor.id,
          actorRole: aktor.peran,
          action: 'anggaran_tahunan.buka_kembali',
          entity: 'annual_budget',
          entityId: dok.id,
          summary: `Membuka kembali ${sebutan}: ${alasan}`,
          before: {
            status: dok.status,
            closedAt: dok.closedAt?.toISOString() ?? null,
            closedBy: dok.closedBy,
          },
          after: { status: 'berlaku', alasan },
        },
        tx,
      );
    });

    // FR-28: penyusun dan GAF Manajer diberi tahu; pelaku disaring pemberitahu.
    await this.pemberitahu.beritahu({
      peristiwa: 'dibuka',
      docType: 'annual',
      docId: dok.id,
      sebutan,
      tautan: 'tahunan',
      kepada: await penggunaBerperan(this.prisma, ['amf', 'gaf']),
      oleh: aktor.id,
      keterangan: alasan,
    });
  }

  /** US-29 — menolak di tahap yang sedang berjalan; dokumen kembali ke draf (FR-26, BR-07). */
  async tolak(year: number, pemutus: PemutusTransisi, alasan: string): Promise<void> {
    const { tahun, dok, sebutan, tahap } = await this.siapkanKeputusan(year, pemutus);
    const nomor = NOMOR_TAHAP_TAHUNAN[tahap];
    const sekarang = new Date();

    await this.prisma.$transaction(async (tx) => {
      const hasil = await tx.anggaranTahunan.updateMany({
        where: this.syaratTahap(dok.id, tahap),
        data: {
          status: 'draf',
          approvedGafAt: null,
          approvedGafBy: null,
          approvedDirAt: null,
          approvedDirBy: null,
          updatedBy: pemutus.id,
        },
      });
      if (hasil.count === 0) {
        throw new ConflictException(
          galat('ERR-03', `${sebutan} baru saja diputuskan pengguna lain; muat ulang dokumen.`),
        );
      }
      await selaraskanStatusTahun(tx, tahun.id, 'draf');
      await tx.persetujuan.create({
        data: {
          docType: 'annual',
          docId: dok.id,
          roleCode: PERAN_TAHAP_TAHUNAN[tahap],
          decision: 'tolak',
          reason: alasan,
          decidedBy: pemutus.id,
          decidedAt: sekarang,
        },
      });
      await this.audit.catat(
        {
          actorUserId: pemutus.id,
          actorRole: pemutus.peran,
          action: 'anggaran_tahunan.tolak',
          entity: 'annual_budget',
          entityId: dok.id,
          summary: `Menolak ${sebutan} (tahap ${nomor}): ${alasan}`,
          before: { status: dok.status, tahap },
          after: { status: 'draf', alasan },
        },
        tx,
      );
    });

    await this.pemberitahu.beritahu({
      peristiwa: 'ditolak',
      docType: 'annual',
      docId: dok.id,
      sebutan,
      tautan: 'tahunan',
      kepada: await this.penyusun(dok.submittedBy),
      oleh: pemutus.id,
      keterangan: alasan,
    });
  }
}
