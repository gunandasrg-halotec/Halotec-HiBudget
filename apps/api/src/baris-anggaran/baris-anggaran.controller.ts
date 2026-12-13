/**
 * API-12 `GET /annual/:year/lines?tab=`, API-13 `PATCH /annual/:year/lines`, API-14
 * `POST /annual/:year/lines/add-account` (US-20, FR-06, FR-06a, FR-08, FR-14, BR-02).
 */
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import {
  peranAktor,
  type BagianAkun,
  type KategoriPendapatan,
  type KodeCakupan,
  type KodePeran,
} from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoSalin, DtoSaringanBaris, DtoTambahAkun, DtoUbahBaris } from './dto.js';
import { SalinAnggaranService, type HasilSalin } from './salin.service.js';
import {
  BarisAnggaranService,
  type Aktor,
  type BarisTab,
  type TabAnggaran,
} from './baris-anggaran.service.js';

function aktorDari(m: MuatanAkses): Aktor {
  const peran = m.peran as KodePeran[];
  return {
    id: m.sub,
    peran,
    super: m.super,
    cakupan: m.cakupan as KodeCakupan,
    peranAktor: peranAktor(peran, m.super),
  };
}

const KEADAAN_TAHUN = {
  dokumen: 'anggaran_tahunan',
  sumber: { dari: 'param', kunci: 'year' },
} as const;

@Controller('annual')
export class BarisAnggaranController {
  constructor(
    private readonly baris: BarisAnggaranService,
    private readonly salinan: SalinAnggaranService,
  ) {}

  @Get(':year/lines')
  @Butuh('lihat_anggaran')
  tab(
    @Param('year', ParseIntPipe) year: number,
    @Query() q: DtoSaringanBaris,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<TabAnggaran> {
    return this.baris.tab(year, q.tab as BagianAkun, aktorDari(p));
  }

  @Patch(':year/lines')
  @Butuh('isi_anggaran_tahunan')
  @ButuhKeadaan(KEADAAN_TAHUN)
  ubah(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoUbahBaris,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<{ diubah: number }> {
    return this.baris.ubah(
      year,
      b.perubahan.map((x) => ({ ...x, category: x.category as KategoriPendapatan | null })),
      aktorDari(p),
    );
  }

  @Post(':year/lines/add-account')
  @Butuh('isi_anggaran_tahunan')
  @ButuhKeadaan(KEADAAN_TAHUN)
  tambahAkun(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoTambahAkun,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<BarisTab[]> {
    return this.baris.tambahAkun(year, b.accountId, aktorDari(p));
  }

  /** API-16 — salin dari anggaran atau realisasi tahun lalu (US-25, FR-12). */
  @Post(':year/copy-from')
  @Butuh('isi_anggaran_tahunan')
  @ButuhKeadaan(KEADAAN_TAHUN)
  salin(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoSalin,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<HasilSalin> {
    return this.salinan.salin(year, b.sumber, aktorDari(p));
  }
}
