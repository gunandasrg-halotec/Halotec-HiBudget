/**
 * Log audit (ENT-24, SRS-A05). Hanya menambah baris; basis data menolak
 * `UPDATE` dan `DELETE` lewat pemicu (SRS-D05).
 */
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
}
