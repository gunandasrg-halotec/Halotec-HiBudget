/**
 * `GET /approvals/inbox` — Kotak Persetujuan (US-33, FR-24…FR-27, SRS-S08).
 *
 * Terbuka bagi Direktur, GAF Manajer, Asisten Manajer Finance, dan Asisten Manajer
 * Accounting (PRD §4, mockup `NAV` 'setuju'); peran lain 403 (ERR-02). Belum bernomor di SRS.
 */
import { Controller, Get } from '@nestjs/common';
import type { KodePeran, KotakPersetujuan } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { KotakPersetujuanService } from './kotak-persetujuan.service.js';

@Controller('approvals')
export class KotakPersetujuanController {
  constructor(private readonly kotak: KotakPersetujuanService) {}

  @Get('inbox')
  @Butuh('lihat_kotak_persetujuan')
  ambil(@PenggunaSaatIni() p: MuatanAkses): Promise<KotakPersetujuan> {
    return this.kotak.kotak({ peran: p.peran as KodePeran[], super: p.super });
  }
}
