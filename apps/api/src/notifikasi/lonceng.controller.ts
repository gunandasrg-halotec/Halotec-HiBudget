/**
 * API-37 lonceng notifikasi (US-62, FR-28).
 *
 * Tanpa `@Butuh(...)`: setiap peran yang sudah masuk boleh membaca lonceng miliknya
 * sendiri (`PenjagaSesi` tetap berlaku). Notifikasi orang lain tidak pernah terlihat.
 */
import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoDaftarLonceng } from './dto.js';
import { LoncengService, type ButirLonceng, type DaftarLonceng } from './lonceng.service.js';

@Controller('notifications')
export class LoncengController {
  constructor(private readonly lonceng: LoncengService) {}

  @Get()
  daftar(@Query() q: DtoDaftarLonceng, @PenggunaSaatIni() p: MuatanAkses): Promise<DaftarLonceng> {
    return this.lonceng.daftar(p.sub, q.limit);
  }

  /** Didaftarkan sebelum `:id/read` agar tidak tertukar. */
  @Post('read-all')
  @HttpCode(200)
  tandaiSemua(@PenggunaSaatIni() p: MuatanAkses): Promise<{ ditandai: number }> {
    return this.lonceng.tandaiSemuaDibaca(p.sub);
  }

  @Post(':id/read')
  @HttpCode(200)
  tandai(
    @Param('id', new ParseUUIDPipe()) id: string,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<ButirLonceng> {
    return this.lonceng.tandaiDibaca(p.sub, id);
  }
}
