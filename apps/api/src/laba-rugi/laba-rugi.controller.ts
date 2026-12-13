/** API-15 `GET /annual/:year/income-statement` (US-23, FR-07, FR-14b, RUL-01…RUL-03). */
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Butuh } from '../akses/dekorator.js';
import { LabaRugiService, type LabaRugi } from './laba-rugi.service.js';

@Controller('annual')
export class LabaRugiController {
  constructor(private readonly labaRugi: LabaRugiService) {}

  @Get(':year/income-statement')
  @Butuh('lihat_anggaran')
  hitung(@Param('year', ParseIntPipe) year: number): Promise<LabaRugi> {
    return this.labaRugi.hitung(year);
  }
}
