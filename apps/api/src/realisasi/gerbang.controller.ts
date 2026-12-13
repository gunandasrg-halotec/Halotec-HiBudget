/** US-50 — `GET /realization/:year/gate` (RUL-25): gerbang realisasi per bulan beserta sebabnya. */
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import type { GerbangRealisasi } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { GerbangRealisasiService } from './gerbang.service.js';

@Controller('realization')
export class GerbangRealisasiController {
  constructor(private readonly gerbang: GerbangRealisasiService) {}

  @Get(':year/gate')
  @Butuh('lihat_anggaran')
  baca(@Param('year', ParseIntPipe) year: number): Promise<GerbangRealisasi> {
    return this.gerbang.baca(year);
  }
}
