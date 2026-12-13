/**
 * US-63 / FR-28 — pengingat dokumen yang menunggu keputusan lebih dari 2 hari kerja.
 *
 * Dokumen berstatus `diajukan` dicek per tahap: anggaran tahunan menunggu GAF Manajer
 * (sejak diajukan) lalu Direktur (sejak tahap 1 disetujui); anggaran kas menunggu GAF
 * Manajer dan Direktur secara paralel (sejak diajukan), hanya yang belum memutuskan.
 * Pengingat dikirim lewat pemberitahu status (surel + lonceng) hanya ke penyetuju yang
 * masih menunggu.
 *
 * Tanpa duplikat: satu pengingat per dokumen per penyetuju per **masa tunggu** — bila sudah
 * ada notifikasi `pengingat` untuk pasangan itu sejak masa tunggunya dimulai, tidak dikirim lagi.
 * Pengajuan ulang atau pindah tahap memulai masa tunggu baru.
 */
import { Inject, Injectable } from '@nestjs/common';
import { sebutanAnggaranKas, type KodePeran } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { PEMBERITAHU_STATUS, type PemberitahuStatus } from '../notifikasi/pemberitahu.js';
import { penggunaBerperan } from '../persetujuan/penerima.js';
import { perluDiingatkan } from './hari-kerja.js';

export interface HasilPengingat {
  /** Dokumen yang memicu setidaknya satu pengingat baru. */
  dokumenDiingatkan: number;
  /** Jumlah penerima yang dikirimi pengingat. */
  penerima: number;
}

interface Kandidat {
  docType: 'annual' | 'monthly_cash';
  docId: string;
  sebutan: string;
  sejak: Date;
  peran: KodePeran[];
  keterangan: string;
}

@Injectable()
export class PengingatPersetujuanService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PEMBERITAHU_STATUS) private readonly pemberitahu: PemberitahuStatus,
  ) {}

  /** Dokumen yang sedang menunggu keputusan beserta tahap dan peran yang ditunggu. */
  private async kandidat(): Promise<Kandidat[]> {
    const hasil: Kandidat[] = [];
    const tahunan = await this.prisma.anggaranTahunan.findMany({
      where: { status: 'diajukan' },
      include: { tahun: { select: { year: true } } },
    });
    for (const d of tahunan) {
      const sebutan = `Anggaran Tahunan ${d.tahun.year} versi ${d.version}`;
      if (d.approvedGafAt === null) {
        if (d.submittedAt) {
          hasil.push({
            docType: 'annual',
            docId: d.id,
            sebutan,
            sejak: d.submittedAt,
            peran: ['gaf'],
            keterangan: 'Tahap 1 — menunggu keputusan GAF Manajer.',
          });
        }
      } else if (d.approvedDirAt === null) {
        hasil.push({
          docType: 'annual',
          docId: d.id,
          sebutan,
          sejak: d.approvedGafAt,
          peran: ['dir'],
          keterangan: 'Tahap 2 — menunggu keputusan Direktur.',
        });
      }
    }
    const kas = await this.prisma.anggaranKasBulanan.findMany({
      where: { status: 'diajukan' },
      include: { tahun: { select: { year: true } } },
    });
    for (const d of kas) {
      if (!d.submittedAt) continue;
      const peran: KodePeran[] = [];
      if (d.approvedGafAt === null) peran.push('gaf');
      if (d.approvedDirAt === null) peran.push('dir');
      if (peran.length === 0) continue;
      hasil.push({
        docType: 'monthly_cash',
        docId: d.id,
        sebutan: sebutanAnggaranKas(d.tahun.year, d.month),
        sejak: d.submittedAt,
        peran,
        keterangan: 'Persetujuan paralel GAF Manajer dan Direktur',
      });
    }
    return hasil;
  }

  /** Menjalankan satu putaran pengecekan pada waktu `sekarang`. */
  async jalankan(sekarang: Date = new Date()): Promise<HasilPengingat> {
    const hasil: HasilPengingat = { dokumenDiingatkan: 0, penerima: 0 };
    for (const k of await this.kandidat()) {
      if (!perluDiingatkan(k.sejak, sekarang)) continue;
      const menunggu = await penggunaBerperan(this.prisma, k.peran);
      if (menunggu.length === 0) continue;
      const sudah = await this.prisma.notifikasi.findMany({
        where: {
          event: 'pengingat',
          docType: k.docType,
          docId: k.docId,
          penggunaId: { in: menunggu },
          createdAt: { gte: k.sejak },
        },
        select: { penggunaId: true },
      });
      const sudahIngat = new Set(sudah.map((s) => s.penggunaId));
      const baru = menunggu.filter((id) => !sudahIngat.has(id));
      if (baru.length === 0) continue;
      await this.pemberitahu.beritahu({
        peristiwa: 'pengingat',
        docType: k.docType,
        docId: k.docId,
        sebutan: k.sebutan,
        tautan: 'setuju',
        kepada: baru,
        oleh: null,
        keterangan: `${k.keterangan} Sudah menunggu lebih dari 2 hari kerja.`,
      });
      hasil.dokumenDiingatkan++;
      hasil.penerima += baru.length;
    }
    return hasil;
  }
}
