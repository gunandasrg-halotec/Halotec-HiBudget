/** API-11 `GET /annual/:year` — dokumen, status, versi, dan hak pengguna atasnya (US-19). */
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import type { KodeCakupan, KodePeran } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  AnggaranTahunanService,
  type RingkasanAnggaranTahunan,
} from './anggaran-tahunan.service.js';

@Controller('annual')
export class AnggaranTahunanController {
  constructor(private readonly anggaran: AnggaranTahunanService) {}

  @Get(':year')
  @Butuh('lihat_anggaran')
  ringkas(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    return this.anggaran.ringkas(year, {
      peran: p.peran as KodePeran[],
      super: p.super,
      cakupan: p.cakupan as KodeCakupan,
    });
  }
}
