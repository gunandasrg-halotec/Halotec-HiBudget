/**
 * API-32 `GET /sync/status` — sumber data aktif, waktu sinkron, periode tercakup, hasil terakhir.
 * API-33 `POST /sync/run` — memicu sinkronisasi manual (US-48, US-51, FR-36).
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { AktualProyekService, type LaporanTagProyek } from '../realisasi/aktual-proyek.service.js';
import { PemetaanProdukService, type LaporanPemetaan } from '../realisasi/pemetaan.service.js';
import {
  SinkronisasiService,
  type RunSinkron,
  type SumberAktif,
  type StatusSinkron,
} from './sinkronisasi.service.js';

class DtoPetakanProduk extends createZodDto(
  z.object({ produkId: z.string().trim().min(1), projectId: z.string().uuid() }),
) {}

@Controller('sync')
export class SinkronisasiController {
  constructor(
    private readonly sinkron: SinkronisasiService,
    private readonly pemetaan: PemetaanProdukService,
    private readonly aktual: AktualProyekService,
  ) {}

  @Get('status')
  @Butuh('picu_sinkronisasi')
  status(): Promise<StatusSinkron> {
    return this.sinkron.status();
  }

  /** FR-36b — penanda sumber data pada layar realisasi; terbuka bagi pelihat anggaran. */
  @Get('source')
  @Butuh('lihat_anggaran')
  sumber(): Promise<SumberAktif> {
    return this.sinkron.sumberAktif();
  }

  @Post('run')
  @HttpCode(202)
  @Butuh('picu_sinkronisasi')
  picu(@PenggunaSaatIni() p: MuatanAkses): Promise<RunSinkron> {
    return this.sinkron.picu({
      id: p.sub,
      peranAudit: peranAktor(p.peran as KodePeran[], p.super),
    });
  }

  /** API-49 (US-98) — tag proyek yang terlihat pada transaksi Jurnal, dicocokkan ke proyek HiBudget. */
  @Get('project-tags')
  @Butuh('picu_sinkronisasi')
  tagProyek(@Query('year') year?: string): Promise<LaporanTagProyek> {
    const y = Number(year);
    return this.aktual.laporanTag(
      Number.isInteger(y) && y > 2000 ? y : new Date().getUTCFullYear(),
    );
  }

  /** US-52 — produk Jurnal yang invoicenya belum terpetakan ke proyek (SRS-I06, RSK-03). */
  @Get('unmapped-products')
  @Butuh('picu_sinkronisasi')
  takTerpetakan(): Promise<LaporanPemetaan> {
    return this.pemetaan.laporan();
  }

  /** US-52 — memetakan produk Jurnal ke proyek (K-16); langsung berlaku pada invoice tersalin. */
  @Post('product-mapping')
  @HttpCode(200)
  @Butuh('kelola_master')
  petakan(@Body() b: DtoPetakanProduk, @PenggunaSaatIni() p: MuatanAkses) {
    return this.pemetaan.petakan(b, {
      id: p.sub,
      peranAudit: peranAktor(p.peran as KodePeran[], p.super),
    });
  }

  @Delete('product-mapping/:projectId')
  @Butuh('kelola_master')
  lepas(@Param('projectId', ParseUUIDPipe) projectId: string, @PenggunaSaatIni() p: MuatanAkses) {
    return this.pemetaan.lepas(projectId, {
      id: p.sub,
      peranAudit: peranAktor(p.peran as KodePeran[], p.super),
    });
  }
}
