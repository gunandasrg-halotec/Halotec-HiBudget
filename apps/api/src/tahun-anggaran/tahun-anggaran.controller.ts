/**
 * API-05 — tahun anggaran (US-13, FR-01).
 *
 * Melihat: seluruh peran. Membuat: GAF Manajer dan Admin (mockup `P.tahun`; Direktur lewat
 * Super User). Saldo kas awal: juga Asisten Manajer Finance, penyusun anggaran kas (FR-16),
 * dan hanya selama tahunnya belum diajukan atau ditutup (SRS-S06).
 */
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoBuatTahun, DtoUbahTahun } from './dto.js';
import {
  TahunAnggaranService,
  type Aktor,
  type DaftarTahun,
  type RingkasanTahun,
} from './tahun-anggaran.service.js';

export function aktorDari(muatan: MuatanAkses): Aktor {
  return { id: muatan.sub, peran: peranAktor(muatan.peran as KodePeran[], muatan.super) };
}

@Controller('fiscal-years')
export class TahunAnggaranController {
  constructor(private readonly tahun: TahunAnggaranService) {}

  @Get()
  @Butuh('lihat_anggaran')
  daftar(): Promise<DaftarTahun> {
    return this.tahun.daftar();
  }

  @Post()
  @Butuh('kelola_tahun_anggaran')
  buat(
    @Body() badan: DtoBuatTahun,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ): Promise<RingkasanTahun> {
    return this.tahun.buat(badan.year, badan.openingCash, aktorDari(aktor));
  }

  @Patch(':year')
  @Butuh('kelola_tahun_anggaran', 'isi_anggaran_kas_tahunan')
  @ButuhKeadaan({ dokumen: 'tahun_anggaran', sumber: { dari: 'param', kunci: 'year' } })
  ubah(
    @Param('year', ParseIntPipe) year: number,
    @Body() badan: DtoUbahTahun,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ): Promise<RingkasanTahun> {
    return this.tahun.ubahSaldoAwal(year, badan.openingCash, aktorDari(aktor));
  }
}
