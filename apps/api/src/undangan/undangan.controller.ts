/**
 * Titik akhir undangan dan aktivasi (US-07, SRS-S09).
 *
 * `POST users/:id/invite` hanya untuk Admin (dan Super User). Dua titik akhir
 * lainnya publik karena dipakai orang yang belum punya kata sandi.
 */
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { UndanganService, type KeadaanUndangan } from './undangan.service.js';
import { DtoAktivasi, DtoLupa } from './dto.js';
import { PenggunaSaatIni, Publik } from '../auth/publik.decorator.js';
import { Butuh } from '../akses/dekorator.js';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import type { MuatanAkses } from '../auth/auth.service.js';
import type { PermintaanBersesi } from '../auth/penjaga-sesi.js';

@Controller()
export class UndanganController {
  constructor(private readonly undangan: UndanganService) {}

  /** Mengirim (atau mengirim ulang) undangan aktivasi. */
  @Butuh('kelola_pengguna')
  @Post('users/:id/invite')
  async kirim(@Param('id', new ParseUUIDPipe()) id: string, @PenggunaSaatIni() aktor: MuatanAkses) {
    const hasil = await this.undangan.kirim(id, 'undangan', {
      id: aktor.sub,
      peran: peranAktor(aktor.peran as KodePeran[], aktor.super),
    });
    return { kedaluwarsa: hasil.kedaluwarsa.toISOString(), tautan: hasil.tautan };
  }

  /** Memeriksa tautan sebelum layar aktivasi digambar. */
  @Publik()
  @Get('auth/invitation/:token')
  periksa(@Param('token') token: string): Promise<KeadaanUndangan> {
    return this.undangan.periksa(token);
  }

  /** Menetapkan kata sandi lewat tautan; pengguna tetap harus masuk sesudahnya. */
  @Publik()
  @Post('auth/activate')
  async aktifkan(@Body() badan: DtoAktivasi) {
    const hasil = await this.undangan.aktifkan(badan.token, badan.kataSandi);
    return { aktif: true, email: hasil.email };
  }

  /**
   * API-04a `POST /auth/forgot-password` (US-08) — meminta tautan setel ulang.
   * Jawabannya selalu sama agar tidak membocorkan surel mana yang terdaftar.
   */
  @Publik()
  @HttpCode(200)
  @Post('auth/forgot-password')
  async lupa(@Body() badan: DtoLupa, @Req() permintaan: PermintaanBersesi) {
    await this.undangan.mintaSetelUlang(badan.email, permintaan.ip ?? null);
    return {
      pesan: 'Bila surel itu terdaftar, tautan setel ulang sudah dikirim ke kotak masuknya.',
    };
  }

  /** API-04a `POST /auth/reset-password` (US-08) — menetapkan kata sandi baru lewat tautan. */
  @Publik()
  @Post('auth/reset-password')
  async setelUlang(@Body() badan: DtoAktivasi) {
    const hasil = await this.undangan.aktifkan(badan.token, badan.kataSandi);
    return { aktif: true, email: hasil.email };
  }
}
