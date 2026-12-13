/** API-28 `GET /reports/budget-vs-actual?year=&from=&to=` (US-57, FR-38, FR-54). */
import { Controller, Get, Query } from '@nestjs/common';
import { Butuh } from '../../akses/dekorator.js';
import { AvrService, type HasilAvr } from './avr.service.js';

const angka = (v: string | undefined, bawaan: number) =>
  v === undefined || v === '' ? bawaan : Number(v);

@Controller('reports')
export class AvrController {
  constructor(private readonly avr: AvrService) {}

  @Get('budget-vs-actual')
  @Butuh('lihat_laporan')
  baca(
    @Query('year') year?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<HasilAvr> {
    return this.avr.baca(angka(year, new Date().getFullYear()), angka(from, 1), angka(to, 12));
  }
}
