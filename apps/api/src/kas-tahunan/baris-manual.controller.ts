/**
 * Baris manual B3/D4 anggaran kas tahunan (US-38, FR-14e bag. 3, FR-14f bag. 4, ENT-17).
 * SRS §7.4 belum memberi nomor API untuk kedua titik akhir ini (API-19 hanya PATCH jadwal).
 *
 * - `POST /annual/:year/cash/lines` — menambah baris manual, menjawab `BarisKas`.
 * - `DELETE /annual/:year/cash/lines/:id` — menghapus baris manual beserta jadwalnya.
 */
import { Body, Controller, Delete, Param, ParseIntPipe, ParseUUIDPipe, Post } from '@nestjs/common';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { BarisManualKasService, DtoTambahBarisKas } from './baris-manual.js';
import { KEADAAN_SUNTING_KAS, aktorKas } from './kas-tahunan.controller.js';
import type { BarisKas } from './tipe.js';

@Controller('annual')
export class BarisManualKasController {
  constructor(private readonly baris: BarisManualKasService) {}

  @Post(':year/cash/lines')
  @Butuh('isi_anggaran_kas_tahunan')
  @ButuhKeadaan(KEADAAN_SUNTING_KAS)
  tambah(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoTambahBarisKas,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<BarisKas> {
    return this.baris.tambah(year, b, aktorKas(p));
  }

  @Delete(':year/cash/lines/:id')
  @Butuh('isi_anggaran_kas_tahunan')
  @ButuhKeadaan(KEADAAN_SUNTING_KAS)
  hapus(
    @Param('year', ParseIntPipe) year: number,
    @Param('id', new ParseUUIDPipe()) id: string,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<{ dihapus: string }> {
    return this.baris.hapus(year, id, aktorKas(p));
  }
}
