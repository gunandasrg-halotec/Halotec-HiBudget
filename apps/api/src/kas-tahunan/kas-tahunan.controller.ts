/**
 * API-18 `GET /annual/:year/cash` — seluruh baris anggaran kas tahunan A–F (US-35).
 * API-19 `PATCH /annual/:year/cash/lines` — jadwal per bulan B1, B2, B3, D1, D4 (US-35).
 * API-21 `POST /annual/:year/cash/pull-aging` — tarik piutang terbuka ke B1 (US-36).
 */
import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoUbahJadwalKas } from './dto.js';
import { KasTahunanService, type AktorKas } from './kas-tahunan.service.js';
import type { KasTahunan } from './tipe.js';
import { PiutangKasService, type HasilTarikPiutang } from './piutang.js';

export function aktorKas(m: MuatanAkses): AktorKas {
  return { id: m.sub, peran: peranAktor(m.peran as KodePeran[], m.super) };
}

/** Penyuntingan kas tahunan mengikuti keadaan dokumen tahunan (BR-02, K-24). */
export const KEADAAN_SUNTING_KAS = {
  dokumen: 'anggaran_tahunan',
  sumber: { dari: 'param', kunci: 'year' },
} as const;

@Controller('annual')
export class KasTahunanController {
  constructor(
    private readonly kas: KasTahunanService,
    private readonly piutang: PiutangKasService,
  ) {}

  @Get(':year/cash')
  @Butuh('lihat_anggaran')
  baca(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<KasTahunan> {
    return this.kas.baca(year, { peran: p.peran as KodePeran[], super: p.super });
  }

  @Patch(':year/cash/lines')
  @Butuh('isi_anggaran_kas_tahunan')
  @ButuhKeadaan(KEADAAN_SUNTING_KAS)
  ubahJadwal(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoUbahJadwalKas,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<{ diubah: number }> {
    return this.kas.ubahJadwal(year, b.perubahan, aktorKas(p));
  }

  /** API-21 — menarik piutang terbuka (B1) dari Jurnal; hutang (D1) menyusul di US-39. */
  @Post(':year/cash/pull-aging')
  @HttpCode(200)
  @Butuh('isi_anggaran_kas_tahunan')
  @ButuhKeadaan(KEADAAN_SUNTING_KAS)
  async tarikAging(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<{ piutang: HasilTarikPiutang }> {
    return { piutang: await this.piutang.tarikPiutang(year, aktorKas(p)) };
  }
}
