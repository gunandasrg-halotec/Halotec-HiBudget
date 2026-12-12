/** Titik akhir autentikasi: API-01 `POST /auth/login`, API-02, dan API-03 `GET /me`. */
import { Body, Controller, Get, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AuthService, type MuatanAkses } from './auth.service.js';
import { DtoMasuk } from './dto.js';
import { hapusKukiSesi, pasangKukiSesi, KUKI_SEGAR } from './kuki.js';
import { PenggunaSaatIni, Publik } from './publik.decorator.js';
import type { PermintaanBersesi } from './penjaga-sesi.js';
import { galat } from '../galat.js';

interface Profil {
  id: string;
  email: string;
  nama: string;
  peran: string[];
  cakupan: string;
  super: boolean;
}

function keProfil(muatan: MuatanAkses): Profil {
  return {
    id: muatan.sub,
    email: muatan.email,
    nama: muatan.nama,
    peran: muatan.peran,
    cakupan: muatan.cakupan,
    super: muatan.super,
  };
}

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** API-01 — masuk; menetapkan cookie sesi `httpOnly`. */
  @Publik()
  @Post('auth/login')
  async masuk(
    @Body() badan: DtoMasuk,
    @Req() permintaan: PermintaanBersesi,
    @Res({ passthrough: true }) balas: FastifyReply,
  ): Promise<Profil> {
    const hasil = await this.auth.masuk(badan.email, badan.kataSandi, {
      ip: permintaan.ip,
      userAgent: permintaan.headers['user-agent'] ?? null,
    });

    pasangKukiSesi(balas, hasil.tokenAkses, hasil.tokenSegar);
    return keProfil(hasil.profil);
  }

  /** API-02 — memperbarui sesi yang hampir berakhir. */
  @Publik()
  @Post('auth/refresh')
  async perbarui(
    @Req() permintaan: PermintaanBersesi,
    @Res({ passthrough: true }) balas: FastifyReply,
  ): Promise<Profil> {
    const tokenSegar = permintaan.cookies?.[KUKI_SEGAR];
    if (!tokenSegar) {
      throw new UnauthorizedException(galat('ERR-01', 'Tidak ada sesi untuk diperbarui.'));
    }

    const hasil = await this.auth.perbarui(tokenSegar, {
      ip: permintaan.ip,
      userAgent: permintaan.headers['user-agent'] ?? null,
    });

    pasangKukiSesi(balas, hasil.tokenAkses, hasil.tokenSegar);
    return keProfil(hasil.profil);
  }

  /** API-02 — keluar; mencabut sesi penyegar dan membuang cookie. */
  @Publik()
  @Post('auth/logout')
  async keluar(
    @Req() permintaan: PermintaanBersesi,
    @Res({ passthrough: true }) balas: FastifyReply,
  ): Promise<{ keluar: true }> {
    await this.auth.keluar(permintaan.cookies?.[KUKI_SEGAR], permintaan.pengguna?.sub ?? null);
    hapusKukiSesi(balas);
    return { keluar: true };
  }

  /** API-03 — profil, peran, dan cakupan pengguna yang sedang masuk. */
  @Get('me')
  async saya(@PenggunaSaatIni() pengguna: MuatanAkses): Promise<Profil> {
    // Diambil ulang dari basis data agar perubahan peran langsung terasa.
    return keProfil(await this.auth.profil(pengguna.sub));
  }
}
