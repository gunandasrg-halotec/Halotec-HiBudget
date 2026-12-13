/**
 * API-11 `GET /annual/:year` — dokumen, status, versi, dan hak pengguna atasnya (US-19).
 * API-17 `POST /annual/:year/submit` — mengajukan untuk persetujuan (US-28).
 */
import { Controller, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { peranAktor, type KodeCakupan, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  AnggaranTahunanService,
  type Penonton,
  type RingkasanAnggaranTahunan,
} from './anggaran-tahunan.service.js';
import { TransisiTahunanService, type AktorTransisi } from './transisi.service.js';

function penonton(p: MuatanAkses): Penonton {
  return { peran: p.peran as KodePeran[], super: p.super, cakupan: p.cakupan as KodeCakupan };
}

function aktor(p: MuatanAkses): AktorTransisi {
  return { id: p.sub, peran: peranAktor(p.peran as KodePeran[], p.super) };
}

@Controller('annual')
export class AnggaranTahunanController {
  constructor(
    private readonly anggaran: AnggaranTahunanService,
    private readonly transisi: TransisiTahunanService,
  ) {}

  @Get(':year')
  @Butuh('lihat_anggaran')
  ringkas(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    return this.anggaran.ringkas(year, penonton(p));
  }

  @Post(':year/submit')
  @HttpCode(200)
  @Butuh('ajukan_dokumen')
  @ButuhKeadaan({
    dokumen: 'anggaran_tahunan',
    sumber: { dari: 'param', kunci: 'year' },
    keadaan: ['draf'],
  })
  async ajukan(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.transisi.ajukan(year, aktor(p));
    return this.anggaran.ringkas(year, penonton(p));
  }
}
