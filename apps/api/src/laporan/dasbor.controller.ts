/** API-27 `GET /dashboard?year=&period=` (US-53…US-55, FR-46…FR-57, RUL-26). */
import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { adalahKodePeriode, type KodePeriode } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { galat } from '../galat.js';
import { DasborService, type Dasbor } from './dasbor.service.js';

@Controller('dashboard')
export class DasborController {
  constructor(private readonly dasbor: DasborService) {}

  @Get()
  @Butuh('lihat_anggaran')
  baca(@Query('year') year?: string, @Query('period') period?: string): Promise<Dasbor> {
    const tahun = Number(year);
    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
      throw new BadRequestException(galat('ERR-01', 'Parameter year wajib berupa tahun anggaran.'));
    }
    const kode = period ?? 'tahun';
    if (!adalahKodePeriode(kode)) {
      throw new BadRequestException(
        galat('ERR-01', 'Parameter period harus tahun, kw1–kw4, sem1, atau sem2.'),
      );
    }
    return this.dasbor.baca(tahun, kode as KodePeriode);
  }
}
