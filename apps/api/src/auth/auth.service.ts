/**
 * Layanan sesi (API-01, API-02, API-03).
 *
 * Sesi memakai JWT akses 15 menit dan token penyegar 7 hari (SRS-S02). Token penyegar
 * diacak 32 byte dan hanya hash SHA-256-nya yang disimpan di tabel `session`, sehingga
 * sesi dapat dicabut tanpa pernah menyimpan tokennya sendiri.
 */
import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { PENYEDIA_AUTH, type PenyediaAuth } from './penyedia-auth.js';
import { galat } from '../galat.js';

/** Umur token, dalam detik (SRS-S02). */
export const UMUR_AKSES_DETIK = 15 * 60;
export const UMUR_SEGAR_DETIK = 7 * 24 * 60 * 60;

export interface MuatanAkses {
  sub: string;
  email: string;
  nama: string;
  peran: string[];
  cakupan: string;
  super: boolean;
}

export interface KonteksPermintaan {
  ip?: string | null;
  userAgent?: string | null;
}

export interface HasilMasuk {
  tokenAkses: string;
  tokenSegar: string;
  profil: MuatanAkses;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    @Inject(PENYEDIA_AUTH) private readonly penyedia: PenyediaAuth,
  ) {}

  async masuk(email: string, kataSandi: string, konteks: KonteksPermintaan): Promise<HasilMasuk> {
    const hasil = await this.penyedia.verifikasi(email, kataSandi);

    if (hasil.hasil === 'terkunci') {
      throw new UnauthorizedException(
        galat(
          'ERR-01',
          `Akun terkunci sampai ${hasil.sampai.toLocaleTimeString('id-ID')} setelah beberapa percobaan gagal.`,
        ),
      );
    }
    if (hasil.hasil === 'belum-aktif') {
      throw new UnauthorizedException(
        galat('ERR-01', 'Akun belum diaktifkan. Buka tautan undangan untuk menetapkan kata sandi.'),
      );
    }
    if (hasil.hasil === 'nonaktif') {
      throw new UnauthorizedException(galat('ERR-01', 'Akun dinonaktifkan.'));
    }
    if (hasil.hasil === 'kredensial-salah') {
      // Pesan sengaja sama untuk surel tak dikenal dan kata sandi salah.
      throw new UnauthorizedException(galat('ERR-01', 'Surel atau kata sandi salah.'));
    }

    const profil = await this.profil(hasil.identitas.penggunaId);
    const { tokenSegar } = await this.buatSesi(profil.sub, konteks);
    const tokenAkses = await this.jwt.signAsync(profil, { expiresIn: UMUR_AKSES_DETIK });

    await this.audit.catat({
      actorUserId: profil.sub,
      actorRole: profil.peran.join(','),
      action: 'masuk.berhasil',
      entity: 'user',
      entityId: profil.sub,
      summary: `Masuk lewat penyedia ${this.penyedia.nama}.`,
      ip: konteks.ip ?? null,
    });

    return { tokenAkses, tokenSegar, profil };
  }

  /** Memutar token penyegar: sesi lama dicabut, sesi baru diterbitkan (SRS-S02). */
  async perbarui(tokenSegar: string, konteks: KonteksPermintaan): Promise<HasilMasuk> {
    const sesi = await this.prisma.sesi.findUnique({
      where: { refreshTokenHash: hashToken(tokenSegar) },
    });

    if (!sesi || sesi.revokedAt || sesi.expiresAt <= new Date()) {
      throw new UnauthorizedException(galat('ERR-01', 'Sesi berakhir. Silakan masuk kembali.'));
    }

    const pengguna = await this.prisma.pengguna.findUnique({ where: { id: sesi.penggunaId } });
    if (!pengguna || pengguna.status !== 'aktif') {
      await this.cabut(sesi.id);
      throw new UnauthorizedException(galat('ERR-01', 'Akun tidak lagi aktif.'));
    }

    await this.cabut(sesi.id);

    const profil = await this.profil(sesi.penggunaId);
    const { tokenSegar: baru } = await this.buatSesi(profil.sub, konteks);
    const tokenAkses = await this.jwt.signAsync(profil, { expiresIn: UMUR_AKSES_DETIK });

    return { tokenAkses, tokenSegar: baru, profil };
  }

  async keluar(tokenSegar: string | undefined, penggunaId: string | null): Promise<void> {
    if (tokenSegar) {
      const sesi = await this.prisma.sesi.findUnique({
        where: { refreshTokenHash: hashToken(tokenSegar) },
      });
      if (sesi) await this.cabut(sesi.id);
    }

    if (penggunaId) {
      await this.audit.catat({
        actorUserId: penggunaId,
        action: 'keluar',
        entity: 'user',
        entityId: penggunaId,
        summary: 'Keluar dari aplikasi.',
      });
    }
  }

  /** Profil, peran, dan cakupan pengguna (API-03). */
  async profil(penggunaId: string): Promise<MuatanAkses> {
    const pengguna = await this.prisma.pengguna.findUnique({
      where: { id: penggunaId },
      include: { peran: { include: { peran: true } } },
    });

    if (!pengguna) {
      throw new UnauthorizedException(galat('ERR-01', 'Pengguna tidak ditemukan.'));
    }

    const peran = pengguna.peran.map((p) => p.peran.code).sort();

    return {
      sub: pengguna.id,
      email: pengguna.email,
      nama: pengguna.name,
      peran,
      cakupan: pengguna.scope,
      // Super User (K-31, SRS-S08) ditentukan kolom `is_super` pada peran.
      super: pengguna.peran.some((p) => p.peran.isSuper),
    };
  }

  private async buatSesi(
    penggunaId: string,
    konteks: KonteksPermintaan,
  ): Promise<{ tokenSegar: string }> {
    const tokenSegar = randomBytes(32).toString('hex');

    await this.prisma.sesi.create({
      data: {
        penggunaId,
        refreshTokenHash: hashToken(tokenSegar),
        expiresAt: new Date(Date.now() + UMUR_SEGAR_DETIK * 1000),
        ip: konteks.ip ?? null,
        userAgent: konteks.userAgent ?? null,
      },
    });

    return { tokenSegar };
  }

  private async cabut(sesiId: string): Promise<void> {
    await this.prisma.sesi.update({ where: { id: sesiId }, data: { revokedAt: new Date() } });
  }

  /** Membuang sesi kedaluwarsa; dipanggil pekerjaan terjadwal kelak (US-48). */
  async bersihkanSesiKedaluwarsa(): Promise<number> {
    const { count } = await this.prisma.sesi.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    if (count > 0) this.log.log(`${count} sesi kedaluwarsa dibersihkan.`);
    return count;
  }
}
