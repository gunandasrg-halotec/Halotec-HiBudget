/**
 * Log audit (ENT-24, SRS-A05). Hanya menambah baris; basis data menolak
 * `UPDATE` dan `DELETE` lewat pemicu (SRS-D05).
 */
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NAMA_PERAN, type KodePeran } from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';

export interface BarisAudit {
  /** Pengguna pelaku; kosong untuk peristiwa tanpa sesi, mis. masuk gagal. */
  actorUserId?: string | null;
  actorRole?: string | null;
  /** Tindakan singkat, mis. `masuk.berhasil`. */
  action: string;
  /** Entitas yang disentuh, mis. `user`. */
  entity: string;
  entityId?: string | null;
  summary: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  ip?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Menulis satu baris audit. Bila dijalankan di dalam transaksi, berikan
   * klien transaksinya lewat `klien` agar tercatat dalam transaksi yang sama (SRS-A05).
   */
  async catat(baris: BarisAudit, klien: Prisma.TransactionClient | null = null): Promise<void> {
    const db = klien ?? this.prisma;
    await db.logAudit.create({
      data: {
        actorUserId: baris.actorUserId ?? null,
        actorRole: baris.actorRole ?? null,
        action: baris.action,
        entity: baris.entity,
        entityId: baris.entityId ?? null,
        summary: baris.summary,
        ...(baris.before === undefined ? {} : { before: baris.before }),
        ...(baris.after === undefined ? {} : { after: baris.after }),
        ip: baris.ip ?? null,
      },
    });
  }

  /**
   * API-36 `GET /audit` — membaca log audit dari yang terbaru (FR-45).
   *
   * Log tidak pernah disunting maupun dihapus (SRS-D05), sehingga pembacaannya cukup
   * satu arah dengan kursor. Nama pelaku diambil terpisah karena `audit_log` sengaja
   * menyimpan `actor_user_id` apa adanya, tanpa kunci asing: baris audit harus tetap
   * utuh dan terbaca walau penggunanya kelak dihapus.
   */
  async cari(saringan: SaringanAudit): Promise<HalamanLog> {
    const where: Prisma.LogAuditWhereInput = {
      ...(saringan.entity ? { entity: saringan.entity } : {}),
      ...(saringan.entityId ? { entityId: saringan.entityId } : {}),
      ...(saringan.from || saringan.to
        ? {
            at: {
              ...(saringan.from ? { gte: saringan.from } : {}),
              ...(saringan.to ? { lte: saringan.to } : {}),
            },
          }
        : {}),
    };

    // Satu baris lebih banyak daripada yang diminta, untuk tahu apakah masih ada sisa.
    const baris = await this.prisma.logAudit.findMany({
      where,
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: saringan.limit + 1,
      ...(saringan.cursor ? { cursor: { id: saringan.cursor }, skip: 1 } : {}),
    });

    const adaSisa = baris.length > saringan.limit;
    const halaman = adaSisa ? baris.slice(0, saringan.limit) : baris;

    const idPelaku = [
      ...new Set(halaman.map((b) => b.actorUserId).filter((id): id is string => id !== null)),
    ];
    const pengguna =
      idPelaku.length > 0
        ? await this.prisma.pengguna.findMany({
            where: { id: { in: idPelaku } },
            select: { id: true, name: true },
          })
        : [];
    const nama = new Map(pengguna.map((p) => [p.id, p.name]));

    return {
      baris: halaman.map((b) => ({
        id: b.id,
        waktu: b.at.toISOString(),
        pelaku:
          b.actorUserId || b.actorRole
            ? {
                id: b.actorUserId,
                nama: b.actorUserId ? (nama.get(b.actorUserId) ?? null) : null,
                peran: b.actorRole ? (NAMA_PERAN[b.actorRole as KodePeran] ?? b.actorRole) : null,
              }
            : null,
        aksi: b.action,
        entitas: b.entity,
        entitasId: b.entityId,
        ringkasan: b.summary,
      })),
      berikutnya: adaSisa ? (halaman[halaman.length - 1]?.id ?? null) : null,
    };
  }
}

/** Satu baris log audit sebagaimana dibaca layar Log Audit (US-12, FR-45). */
export interface BarisLog {
  id: string;
  waktu: string;
  /**
   * Pelaku. `null` untuk peristiwa tanpa sesi, mis. percobaan masuk yang gagal atau
   * permintaan setel ulang untuk surel tak dikenal — keduanya memang perlu tercatat.
   */
  pelaku: { id: string | null; nama: string | null; peran: string | null } | null;
  aksi: string;
  entitas: string;
  entitasId: string | null;
  ringkasan: string;
}

export interface SaringanAudit {
  entity?: string;
  entityId?: string;
  from?: Date;
  to?: Date;
  limit: number;
  cursor?: string;
}

export interface HalamanLog {
  baris: BarisLog[];
  /** Kursor halaman berikutnya; `null` bila sudah habis. */
  berikutnya: string | null;
}
