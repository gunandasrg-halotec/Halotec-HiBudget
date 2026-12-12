/**
 * Undangan dan aktivasi pengguna (US-07, SRS-S09, FR-44d, K-37).
 *
 * Token diacak 32 byte, hanya hash SHA-256-nya yang disimpan, berlaku 72 jam dan
 * sekali pakai. Mengirim undangan baru membatalkan undangan lama yang masih hidup.
 * Admin tidak pernah mengetahui maupun menetapkan kata sandi pengguna lain:
 * kata sandi hanya ditetapkan pemiliknya sendiri lewat tautan ini.
 */
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { TujuanUndangan } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { SALURAN_NOTIFIKASI, type SaluranNotifikasi } from '../notifikasi/saluran.js';
import { sandikanKataSandi } from '../auth/kata-sandi.js';
import { galat } from '../galat.js';

export const LAMA_UNDANGAN_JAM = 72;

export interface HasilUndangan {
  /** Hanya dikembalikan di luar produksi, agar alur dapat dicoba tanpa surel. */
  tautan?: string;
  kedaluwarsa: Date;
}

export type KeadaanUndangan =
  | { sah: true; nama: string; email: string; tujuan: TujuanUndangan }
  | { sah: false; sebab: 'tidak-dikenal' | 'kedaluwarsa' | 'sudah-dipakai' | 'dibatalkan' };

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class UndanganService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(SALURAN_NOTIFIKASI) private readonly saluran: SaluranNotifikasi,
  ) {}

  private alamatAplikasi(): string {
    return (process.env.APP_BASE_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
  }

  /** Membuat undangan atau tautan setel ulang, lalu mengirimkannya ke surel pengguna. */
  async kirim(
    penggunaId: string,
    tujuan: TujuanUndangan,
    aktor: { id: string; peran: string | null } | null,
  ): Promise<HasilUndangan> {
    const pengguna = await this.prisma.pengguna.findUnique({ where: { id: penggunaId } });
    if (!pengguna) throw new NotFoundException(galat('ERR-04', 'Pengguna tidak ditemukan.'));

    if (tujuan === 'setel_ulang' && pengguna.status === 'nonaktif') {
      throw new BadRequestException(
        galat('ERR-04', 'Pengguna nonaktif tidak dapat menyetel ulang kata sandi.'),
      );
    }

    const token = randomBytes(32).toString('hex');
    const kedaluwarsa = new Date(Date.now() + LAMA_UNDANGAN_JAM * 60 * 60 * 1000);

    await this.prisma.$transaction(async (trx) => {
      // Undangan lama yang masih hidup dibatalkan (SRS-S09).
      await trx.undangan.updateMany({
        where: { penggunaId, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await trx.undangan.create({
        data: {
          penggunaId,
          tokenHash: hashToken(token),
          purpose: tujuan,
          expiresAt: kedaluwarsa,
          createdBy: aktor?.id ?? null,
        },
      });

      await this.audit.catat(
        {
          actorUserId: aktor?.id ?? null,
          actorRole: aktor?.peran ?? null,
          action: tujuan === 'undangan' ? 'undangan.dikirim' : 'setel-ulang.dikirim',
          entity: 'user_invitation',
          entityId: penggunaId,
          summary:
            tujuan === 'undangan'
              ? `Undangan aktivasi dikirim ke ${pengguna.email}, berlaku ${LAMA_UNDANGAN_JAM} jam.`
              : `Tautan setel ulang kata sandi dikirim ke ${pengguna.email}, berlaku ${LAMA_UNDANGAN_JAM} jam.`,
        },
        trx,
      );
    });

    const tautan = `${this.alamatAplikasi()}/#/aktivasi?token=${token}`;

    await this.saluran.kirim({
      kepada: pengguna.email,
      perihal: tujuan === 'undangan' ? 'Aktivasi akun HiBudget' : 'Setel ulang kata sandi HiBudget',
      isi:
        `Halo ${pengguna.name},\n\n` +
        `Buka tautan berikut untuk menetapkan kata sandi Anda. Tautan berlaku ${LAMA_UNDANGAN_JAM} jam ` +
        `dan hanya dapat dipakai satu kali.\n\n${tautan}\n\n` +
        'Bila Anda tidak merasa meminta tautan ini, abaikan surel ini.',
    });

    return {
      kedaluwarsa,
      ...(process.env.NODE_ENV === 'production' ? {} : { tautan }),
    };
  }

  /**
   * US-08 — permintaan setel ulang kata sandi dari layar masuk.
   *
   * Jawabannya selalu sama, baik surelnya terdaftar maupun tidak, agar tidak
   * membocorkan siapa yang punya akun. Permintaan untuk surel asing tetap dicatat
   * di log audit supaya terlihat bila ada yang mencoba-coba.
   */
  async mintaSetelUlang(email: string, ip: string | null): Promise<void> {
    const pengguna = await this.prisma.pengguna.findUnique({ where: { email } });

    if (!pengguna || pengguna.status === 'nonaktif') {
      await this.audit.catat({
        action: 'setel-ulang.ditolak',
        entity: 'user',
        entityId: pengguna?.id ?? null,
        summary: pengguna
          ? `Permintaan setel ulang untuk akun nonaktif ${email} diabaikan.`
          : `Permintaan setel ulang untuk surel tak dikenal ${email} diabaikan.`,
        ip,
      });
      return;
    }

    await this.kirim(pengguna.id, 'setel_ulang', null);
  }

  /** Memeriksa tautan sebelum layar aktivasi digambar. */
  async periksa(token: string): Promise<KeadaanUndangan> {
    const undangan = await this.prisma.undangan.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { pengguna: true },
    });

    if (!undangan) return { sah: false, sebab: 'tidak-dikenal' };
    if (undangan.usedAt) return { sah: false, sebab: 'sudah-dipakai' };
    if (undangan.revokedAt) return { sah: false, sebab: 'dibatalkan' };
    if (undangan.expiresAt <= new Date()) return { sah: false, sebab: 'kedaluwarsa' };

    return {
      sah: true,
      nama: undangan.pengguna.name,
      email: undangan.pengguna.email,
      tujuan: undangan.purpose,
    };
  }

  /**
   * Menetapkan kata sandi lewat tautan. Token langsung dipakai habis, seluruh sesi
   * pengguna dicabut, dan akun menjadi aktif.
   */
  async aktifkan(token: string, kataSandi: string): Promise<{ email: string }> {
    const keadaan = await this.periksa(token);
    if (!keadaan.sah) {
      throw new BadRequestException(
        galat(
          'ERR-04',
          keadaan.sebab === 'kedaluwarsa'
            ? 'Tautan sudah kedaluwarsa. Mintalah tautan baru.'
            : keadaan.sebab === 'sudah-dipakai'
              ? 'Tautan sudah pernah dipakai. Mintalah tautan baru.'
              : 'Tautan tidak berlaku. Mintalah tautan baru.',
        ),
      );
    }

    const hash = await sandikanKataSandi(kataSandi);

    await this.prisma.$transaction(async (trx) => {
      const undangan = await trx.undangan.update({
        where: { tokenHash: hashToken(token) },
        data: { usedAt: new Date() },
      });

      // Tautan lain milik pengguna yang sama ikut hangus.
      await trx.undangan.updateMany({
        where: { penggunaId: undangan.penggunaId, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await trx.pengguna.update({
        where: { id: undangan.penggunaId },
        data: {
          passwordHash: hash,
          status: 'aktif',
          failedLoginCount: 0,
          lockedUntil: null,
        },
      });

      // Kata sandi berganti: seluruh sesi lama tidak berlaku lagi (US-08).
      await trx.sesi.updateMany({
        where: { penggunaId: undangan.penggunaId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await this.audit.catat(
        {
          actorUserId: undangan.penggunaId,
          action: undangan.purpose === 'undangan' ? 'akun.diaktifkan' : 'kata-sandi.disetel-ulang',
          entity: 'user',
          entityId: undangan.penggunaId,
          summary:
            undangan.purpose === 'undangan'
              ? 'Pengguna menetapkan kata sandi lewat tautan undangan dan akun menjadi aktif.'
              : 'Pengguna menetapkan kata sandi baru lewat tautan setel ulang.',
        },
        trx,
      );
    });

    return { email: keadaan.email };
  }
}
