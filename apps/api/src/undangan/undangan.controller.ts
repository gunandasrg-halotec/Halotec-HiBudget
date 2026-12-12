/**
 * Titik akhir undangan dan aktivasi (US-07, SRS-S09).
 *
 * `POST users/:id/invite` hanya untuk Admin (dan Super User). Dua titik akhir
 * lainnya publik karena dipakai orang yang belum punya kata sandi.
 */
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { UndanganService, type KeadaanUndangan } from './undangan.service.js';
import { DtoAktivasi } from './dto.js';
import { PenggunaSaatIni, Publik } from '../auth/publik.decorator.js';
import { Peran, PenjagaPeran } from '../auth/penjaga-peran.js';
import type { MuatanAkses } from '../auth/auth.service.js';

@Controller()
export class UndanganController {
  constructor(private readonly undangan: UndanganService) {}

  /** Mengirim (atau mengirim ulang) undangan aktivasi. */
  @UseGuards(PenjagaPeran)
  @Peran('admin')
  @Post('users/:id/invite')
  async kirim(@Param('id', new ParseUUIDPipe()) id: string, @PenggunaSaatIni() aktor: MuatanAkses) {
    const hasil = await this.undangan.kirim(id, 'undangan', {
      id: aktor.sub,
      peran: aktor.peran[0] ?? 'admin',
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
}
