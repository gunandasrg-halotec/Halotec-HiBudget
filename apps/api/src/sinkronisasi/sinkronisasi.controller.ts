/**
 * API-32 `GET /sync/status` — sumber data aktif, waktu sinkron, periode tercakup, hasil terakhir.
 * API-33 `POST /sync/run` — memicu sinkronisasi manual (US-48, US-51, FR-36).
 */
import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  SinkronisasiService,
  type RunSinkron,
  type StatusSinkron,
} from './sinkronisasi.service.js';

@Controller('sync')
export class SinkronisasiController {
  constructor(private readonly sinkron: SinkronisasiService) {}

  @Get('status')
  @Butuh('picu_sinkronisasi')
  status(): Promise<StatusSinkron> {
    return this.sinkron.status();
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
}
