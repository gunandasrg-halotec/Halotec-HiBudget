/**
 * Riwayat persetujuan dokumen — `GET /approvals/:jenis/:id/history` (US-34, FR-26, FR-45,
 * ENT-23, ENT-24). Hanya membaca; tidak ada titik akhir ubah maupun hapus.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import type { EntriRiwayatPersetujuan, JenisDokumenPersetujuan } from '@hibudget/shared';
import { galat } from '../galat.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ENTITAS_AUDIT, aksiRiwayat, susunRiwayat } from './riwayat.js';

@Injectable()
export class RiwayatPersetujuanService {
  constructor(private readonly prisma: PrismaService) {}

  async riwayat(jenis: JenisDokumenPersetujuan, id: string): Promise<EntriRiwayatPersetujuan[]> {
    const ada =
      jenis === 'annual'
        ? await this.prisma.anggaranTahunan.findUnique({ where: { id }, select: { id: true } })
        : await this.prisma.anggaranKasBulanan.findUnique({ where: { id }, select: { id: true } });
    if (!ada) throw new NotFoundException(galat('ERR-04', 'Dokumen tidak ditemukan.'));

    const [audit, keputusan] = await Promise.all([
      this.prisma.logAudit.findMany({
        where: { entity: ENTITAS_AUDIT[jenis], entityId: id, action: { in: aksiRiwayat(jenis) } },
        orderBy: [{ at: 'asc' }, { id: 'asc' }],
        select: { at: true, actorUserId: true, actorRole: true, action: true, after: true },
      }),
      this.prisma.persetujuan.findMany({
        where: { docType: jenis, docId: id },
        orderBy: [{ decidedAt: 'asc' }, { id: 'asc' }],
        select: { roleCode: true, decision: true, reason: true, decidedBy: true, decidedAt: true },
      }),
    ]);

    // Nama pelaku diambil terpisah: audit_log sengaja tanpa kunci asing ke pengguna.
    const idPelaku = [
      ...new Set([
        ...audit.map((b) => b.actorUserId).filter((x): x is string => x !== null),
        ...keputusan.map((k) => k.decidedBy),
      ]),
    ];
    const pengguna =
      idPelaku.length > 0
        ? await this.prisma.pengguna.findMany({
            where: { id: { in: idPelaku } },
            select: { id: true, name: true },
          })
        : [];

    return susunRiwayat(jenis, audit, keputusan, new Map(pengguna.map((p) => [p.id, p.name])));
  }
}
