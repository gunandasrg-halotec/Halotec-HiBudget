/**
 * Penyedia autentikasi akun lokal (SRS-S03, K-37): surel + kata sandi Argon2id,
 * dengan penguncian lima percobaan gagal berturut-turut selama 15 menit (SRS-S04).
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { cocokkanKataSandi } from './kata-sandi.js';
import type { HasilVerifikasi, PenyediaAuth } from './penyedia-auth.js';

export const BATAS_GAGAL = 5;
export const LAMA_KUNCI_MENIT = 15;

@Injectable()
export class PenyediaAkunLokal implements PenyediaAuth {
  readonly nama = 'akun-lokal';
  private readonly log = new Logger(PenyediaAkunLokal.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async verifikasi(email: string, kataSandi: string): Promise<HasilVerifikasi> {
    const surel = email.trim().toLowerCase();
    const pengguna = await this.prisma.pengguna.findUnique({ where: { email: surel } });

    if (!pengguna) {
      // Surel tak dikenal dicatat tanpa menyebut bahwa surelnya yang salah.
      await this.audit.catat({
        action: 'masuk.gagal',
        entity: 'user',
        summary: `Percobaan masuk gagal untuk surel ${surel} (surel tidak dikenal).`,
      });
      return { hasil: 'kredensial-salah' };
    }

    if (pengguna.lockedUntil && pengguna.lockedUntil > new Date()) {
      await this.audit.catat({
        actorUserId: pengguna.id,
        action: 'masuk.terkunci',
        entity: 'user',
        entityId: pengguna.id,
        summary: `Percobaan masuk saat akun terkunci sampai ${pengguna.lockedUntil.toISOString()}.`,
      });
      return { hasil: 'terkunci', sampai: pengguna.lockedUntil };
    }

    if (pengguna.status === 'menunggu_aktivasi' || !pengguna.passwordHash) {
      await this.audit.catat({
        actorUserId: pengguna.id,
        action: 'masuk.belum-aktif',
        entity: 'user',
        entityId: pengguna.id,
        summary: 'Percobaan masuk oleh pengguna yang belum mengaktifkan akun (SRS-S09).',
      });
      return { hasil: 'belum-aktif' };
    }

    if (pengguna.status === 'nonaktif') {
      await this.audit.catat({
        actorUserId: pengguna.id,
        action: 'masuk.nonaktif',
        entity: 'user',
        entityId: pengguna.id,
        summary: 'Percobaan masuk oleh pengguna nonaktif.',
      });
      return { hasil: 'nonaktif' };
    }

    const cocok = await cocokkanKataSandi(pengguna.passwordHash, kataSandi);

    if (!cocok) {
      const gagal = pengguna.failedLoginCount + 1;
      const terkunci = gagal >= BATAS_GAGAL;
      const sampai = terkunci ? new Date(Date.now() + LAMA_KUNCI_MENIT * 60_000) : null;

      await this.prisma.pengguna.update({
        where: { id: pengguna.id },
        data: {
          failedLoginCount: terkunci ? 0 : gagal,
          lockedUntil: sampai,
        },
      });

      await this.audit.catat({
        actorUserId: pengguna.id,
        action: terkunci ? 'masuk.dikunci' : 'masuk.gagal',
        entity: 'user',
        entityId: pengguna.id,
        summary: terkunci
          ? `Akun dikunci ${LAMA_KUNCI_MENIT} menit setelah ${BATAS_GAGAL} percobaan gagal berturut-turut (SRS-S04).`
          : `Percobaan masuk gagal ke-${gagal} dari ${BATAS_GAGAL}.`,
      });

      if (terkunci) {
        this.log.warn(`Akun ${surel} dikunci ${LAMA_KUNCI_MENIT} menit (SRS-S04).`);
        return { hasil: 'terkunci', sampai: sampai! };
      }
      return { hasil: 'kredensial-salah' };
    }

    await this.prisma.pengguna.update({
      where: { id: pengguna.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    return {
      hasil: 'berhasil',
      identitas: { penggunaId: pengguna.id, email: pengguna.email, nama: pengguna.name },
    };
  }
}
