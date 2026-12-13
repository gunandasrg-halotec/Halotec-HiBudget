/** API-31 — ekspor laporan ke xlsx/pdf: GET /reports/{budget-vs-actual,revenue,cash-weekly}/export (US-60, FR-42). */
import {
  BadRequestException,
  Controller,
  Get,
  ParseIntPipe,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Butuh } from '../../akses/dekorator.js';
import { galat } from '../../galat.js';
import { AvrService } from '../avr/avr.service.js';
import { LaporanKasMingguanService } from '../kas-mingguan.service.js';
import { PendapatanService } from '../pendapatan/pendapatan.service.js';
import { laporanPdf } from './ekspor-pdf.js';
import { laporanXlsx } from './ekspor-xlsx.js';
import type { FormatEkspor, LembarLaporan } from './lembar.js';
import { lembarAvr, lembarKasMingguan, lembarPendapatan } from './susun.js';

const angka = (v: string | undefined, bawaan: number) =>
  v === undefined || v === '' ? bawaan : Number(v);

function periksaFormat(format: string | undefined): FormatEkspor {
  if (format !== 'pdf' && format !== 'xlsx') {
    throw new BadRequestException(galat('ERR-01', 'Format ekspor harus pdf atau xlsx.'));
  }
  return format;
}

@Controller('reports')
export class EksporLaporanController {
  constructor(
    private readonly avr: AvrService,
    private readonly pendapatan: PendapatanService,
    private readonly kas: LaporanKasMingguanService,
  ) {}

  @Get('budget-vs-actual/export')
  @Butuh('lihat_laporan')
  async eksporAvr(
    @Query('format') format: string | undefined,
    @Res({ passthrough: true }) balas: FastifyReply,
    @Query('year') year?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<StreamableFile> {
    const f = periksaFormat(format);
    const data = await this.avr.baca(
      angka(year, new Date().getFullYear()),
      angka(from, 1),
      angka(to, 12),
    );
    return kirim(lembarAvr(data), f, balas);
  }

  @Get('revenue/export')
  @Butuh('lihat_laporan')
  async eksporPendapatan(
    @Query('format') format: string | undefined,
    @Res({ passthrough: true }) balas: FastifyReply,
    @Query('year') year?: string,
    @Query('from') dari?: string,
    @Query('to') sampai?: string,
  ): Promise<StreamableFile> {
    const f = periksaFormat(format);
    const t = Number(year);
    const data = await this.pendapatan.baca(
      Number.isInteger(t) && t > 0 ? t : new Date().getFullYear(),
      dari === undefined ? undefined : Number(dari),
      sampai === undefined ? undefined : Number(sampai),
    );
    return kirim(lembarPendapatan(data), f, balas);
  }

  @Get('cash-weekly/export')
  @Butuh('lihat_laporan')
  async eksporKas(
    @Query('format') format: string | undefined,
    @Res({ passthrough: true }) balas: FastifyReply,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
  ): Promise<StreamableFile> {
    const f = periksaFormat(format);
    return kirim(lembarKasMingguan(await this.kas.baca(year, month)), f, balas);
  }
}

async function kirim(
  lembar: LembarLaporan,
  format: FormatEkspor,
  balas: FastifyReply,
): Promise<StreamableFile> {
  const isi = format === 'pdf' ? await laporanPdf(lembar) : await laporanXlsx(lembar);
  balas.header(
    'Content-Type',
    format === 'pdf'
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  balas.header('Content-Disposition', `attachment; filename="${lembar.namaDasar}.${format}"`);
  return new StreamableFile(isi);
}
