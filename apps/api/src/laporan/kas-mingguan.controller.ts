/** API-30 `GET /reports/cash-weekly?year=&month=` — Laporan Kas Mingguan (US-59, FR-40, FR-56). */
import { Controller, Get, ParseIntPipe, Query } from '@nestjs/common';
import { Butuh } from '../akses/dekorator.js';
import { LaporanKasMingguanService, type LaporanKasMingguan } from './kas-mingguan.service.js';

@Controller('reports')
export class LaporanKasMingguanController {
  constructor(private readonly laporan: LaporanKasMingguanService) {}

  @Get('cash-weekly')
  @Butuh('lihat_laporan')
  baca(
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
  ): Promise<LaporanKasMingguan> {
    return this.laporan.baca(year, month);
  }
}
