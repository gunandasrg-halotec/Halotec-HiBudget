/**
 * Pemberitahu status dokumen lewat surel (US-61, FR-28, ENT-34, K-32).
 *
 * Untuk setiap penerima aktif (pelaku dikecualikan) ditulis satu baris `notification`
 * bersaluran `email`, lalu surelnya dikirim lewat `SALURAN_NOTIFIKASI` (antarmuka
 * `NotificationChannel`) dan barisnya ditandai `terkirim` atau `gagal`.
 *
 * Pengiriman berjalan langsung (inline) setelah transaksi pemanggil selesai — pg-boss
 * (API-37) belum terpasang. Kegagalan apa pun hanya dicatat ke log dan **tidak pernah**
 * dilempar ke pemanggil, agar transisi dokumen tidak ikut gagal.
 */
import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PemberitahuanStatus, PemberitahuStatus } from './pemberitahu.js';
import { SALURAN_NOTIFIKASI, type SaluranNotifikasi } from './saluran.js';
import { saringPenerima, susunSurel } from './susun-pesan.js';

function pesanGalat(e: unknown): string {
  return (e instanceof Error ? e.message : String(e)).slice(0, 1000);
}

@Injectable()
export class PemberitahuSurel implements PemberitahuStatus {
  private readonly log = new Logger('PemberitahuStatus');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SALURAN_NOTIFIKASI) private readonly saluran: SaluranNotifikasi,
  ) {}

  private alamatAplikasi(): string {
    return process.env.APP_BASE_URL ?? 'http://localhost:5173';
  }

  async beritahu(p: PemberitahuanStatus): Promise<void> {
    try {
      await this.kirimSemua(p);
    } catch (e) {
      this.log.error(`Gagal memberitahukan ${p.sebutan} ${p.peristiwa}: ${pesanGalat(e)}`);
    }
  }

  private async kirimSemua(p: PemberitahuanStatus): Promise<void> {
    const ids = saringPenerima(p.kepada, p.oleh);
    if (ids.length === 0) return;

    const [penerima, pelaku] = await Promise.all([
      this.prisma.pengguna.findMany({
        where: { id: { in: ids }, status: 'aktif' },
        select: { id: true, email: true, name: true },
        orderBy: { email: 'asc' },
      }),
      p.oleh
        ? this.prisma.pengguna.findUnique({ where: { id: p.oleh }, select: { name: true } })
        : null,
    ]);

    for (const orang of penerima) {
      const surel = susunSurel(p, orang, this.alamatAplikasi(), pelaku?.name ?? null);
      const baris = await this.prisma.notifikasi.create({
        data: {
          penggunaId: orang.id,
          channel: 'email',
          event: p.peristiwa,
          docType: p.docType,
          docId: p.docId,
          subject: surel.perihal,
          link: surel.jalur,
          status: 'menunggu',
          createdBy: p.oleh,
        },
        select: { id: true },
      });

      try {
        await this.saluran.kirim({ kepada: orang.email, perihal: surel.perihal, isi: surel.isi });
        await this.prisma.notifikasi.update({
          where: { id: baris.id },
          data: { status: 'terkirim', sentAt: new Date() },
        });
      } catch (e) {
        const galat = pesanGalat(e);
        this.log.warn(`Surel ke ${orang.email} gagal (${surel.perihal}): ${galat}`);
        await this.prisma.notifikasi.update({
          where: { id: baris.id },
          data: { status: 'gagal', error: galat },
        });
      }
    }
  }
}
