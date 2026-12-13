/**
 * API-20 `POST /annual/:year/cash/planned-invoices` dan
 * `DELETE /annual/:year/cash/planned-invoices/:id` — rencana invoice B2 (US-37, FR-14e, K-19).
 */
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { KEADAAN_SUNTING_KAS, aktorKas } from './kas-tahunan.controller.js';
import { DtoTambahRencanaInvoice } from './rencana-invoice.dto.js';
import { RencanaInvoiceService, type RingkasanRencanaInvoice } from './rencana-invoice.js';

@Controller('annual')
export class RencanaInvoiceController {
  constructor(private readonly rencana: RencanaInvoiceService) {}

  @Post(':year/cash/planned-invoices')
  @Butuh('isi_anggaran_kas_tahunan')
  @ButuhKeadaan(KEADAAN_SUNTING_KAS)
  tambah(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoTambahRencanaInvoice,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanRencanaInvoice> {
    return this.rencana.tambah(year, b, aktorKas(p));
  }

  @Delete(':year/cash/planned-invoices/:id')
  @HttpCode(204)
  @Butuh('isi_anggaran_kas_tahunan')
  @ButuhKeadaan(KEADAAN_SUNTING_KAS)
  hapus(
    @Param('year', ParseIntPipe) year: number,
    @Param('id', ParseUUIDPipe) id: string,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<void> {
    return this.rencana.hapus(year, id, aktorKas(p));
  }
}
