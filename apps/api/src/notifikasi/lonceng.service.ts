/**
 * Lonceng notifikasi dalam aplikasi (US-62, FR-28, ENT-34, API-37).
 *
 * Hanya membaca dan menandai baris bersaluran `inapp` milik pengguna yang sedang masuk;
 * barisnya ditulis `PemberitahuSurel` bersama baris surel.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { galat } from '../galat.js';

export interface ButirLonceng {
  id: string;
  peristiwa: string;
  docType: string;
  docId: string;
  perihal: string;
  /** Jalur layar tanpa `#/`, mis. `setuju`. */
  tautan: string;
  dibuat: string;
  dibaca: string | null;
}

export interface DaftarLonceng {
  belumDibaca: number;
  butir: ButirLonceng[];
}

const PILIH = {
  id: true,
  event: true,
  docType: true,
  docId: true,
  subject: true,
  link: true,
  createdAt: true,
  readAt: true,
} as const;

interface BarisLonceng {
  id: string;
  event: string;
  docType: string;
  docId: string;
  subject: string;
  link: string;
  createdAt: Date;
  readAt: Date | null;
}

function keButir(b: BarisLonceng): ButirLonceng {
  return {
    id: b.id,
    peristiwa: b.event,
    docType: b.docType,
    docId: b.docId,
    perihal: b.subject,
    tautan: b.link,
    dibuat: b.createdAt.toISOString(),
    dibaca: b.readAt?.toISOString() ?? null,
  };
}

@Injectable()
export class LoncengService {
  constructor(private readonly prisma: PrismaService) {}

  /** API-37 `GET /notifications` — terbaru lebih dulu, plus jumlah belum dibaca. */
  async daftar(penggunaId: string, batas: number): Promise<DaftarLonceng> {
    const milik = { penggunaId, channel: 'inapp' } as const;
    const [baris, belumDibaca] = await Promise.all([
      this.prisma.notifikasi.findMany({
        where: milik,
        select: PILIH,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: batas,
      }),
      this.prisma.notifikasi.count({ where: { ...milik, readAt: null } }),
    ]);
    return { belumDibaca, butir: baris.map(keButir) };
  }

  /**
   * API-37 `POST /notifications/:id/read` — idempoten; waktu baca pertama dipertahankan.
   * Notifikasi milik orang lain dijawab sama dengan yang tidak ada.
   */
  async tandaiDibaca(penggunaId: string, id: string): Promise<ButirLonceng> {
    const milik = { id, penggunaId, channel: 'inapp' } as const;
    await this.prisma.notifikasi.updateMany({
      where: { ...milik, readAt: null },
      data: { readAt: new Date() },
    });
    const baris = await this.prisma.notifikasi.findFirst({ where: milik, select: PILIH });
    if (!baris) throw new NotFoundException(galat('ERR-04', 'Notifikasi tidak ditemukan.'));
    return keButir(baris);
  }

  /** `POST /notifications/read-all` — menandai seluruh lonceng pengguna sebagai dibaca. */
  async tandaiSemuaDibaca(penggunaId: string): Promise<{ ditandai: number }> {
    const hasil = await this.prisma.notifikasi.updateMany({
      where: { penggunaId, channel: 'inapp', readAt: null },
      data: { readAt: new Date() },
    });
    return { ditandai: hasil.count };
  }
}
