/** API-29 `GET /reports/revenue?year=&from=&to=` — Pendapatan: Invoice vs Kas (US-58, FR-39, FR-55). */
import { Controller, Get, Query } from '@nestjs/common';
import { Butuh } from '../../akses/dekorator.js';
import { PendapatanService, type LaporanPendapatan } from './pendapatan.service.js';

@Controller('reports')
export class PendapatanController {
  constructor(private readonly layanan: PendapatanService) {}

  @Get('revenue')
  @Butuh('lihat_laporan')
  baca(
    @Query('year') year?: string,
    @Query('from') dari?: string,
    @Query('to') sampai?: string,
  ): Promise<LaporanPendapatan> {
    const t = Number(year);
    return this.layanan.baca(
      Number.isInteger(t) && t > 0 ? t : new Date().getFullYear(),
      dari === undefined ? undefined : Number(dari),
      sampai === undefined ? undefined : Number(sampai),
    );
  }
}
