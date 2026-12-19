/**
 * API-11 `GET /annual/:year` — dokumen, status, versi, dan hak pengguna atasnya (US-19).
 * API-17 `POST /annual/:year/submit` — mengajukan untuk persetujuan (US-28).
 * API-17 `POST /annual/:year/approve` dan `/reject` — persetujuan berjenjang (US-29).
 * API-17 `POST /annual/:year/close` — menutup dokumen berlaku (US-31, FR-23c, K-24).
 * API-17 `POST /annual/:year/reopen` — membuka kembali dokumen ditutup, khusus Direktur,
 * alasan wajib (US-32, FR-14j, K-24).
 */
import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { peranAktor, type KodeCakupan, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  AnggaranTahunanService,
  type Penonton,
  type RingkasanAnggaranTahunan,
} from './anggaran-tahunan.service.js';
import {
  TransisiTahunanService,
  type AktorTransisi,
  type PemutusTransisi,
} from './transisi.service.js';
import { DtoBukaKembali, DtoTargetPenjualan, DtoTolak, DtoTutup } from './dto.js';

function penonton(p: MuatanAkses): Penonton {
  return { peran: p.peran as KodePeran[], super: p.super, cakupan: p.cakupan as KodeCakupan };
}

function aktor(p: MuatanAkses): AktorTransisi {
  return { id: p.sub, peran: peranAktor(p.peran as KodePeran[], p.super) };
}

function pemutus(p: MuatanAkses): PemutusTransisi {
  return { ...aktor(p), semuaPeran: p.peran as KodePeran[], super: p.super };
}

/** Keputusan hanya pada dokumen yang diajukan; tahapnya diperiksa layanan (SRS-S08). */
const KEADAAN_DIAJUKAN = {
  dokumen: 'anggaran_tahunan',
  sumber: { dari: 'param', kunci: 'year' },
  keadaan: ['diajukan'],
} as const;

@Controller('annual')
export class AnggaranTahunanController {
  constructor(
    private readonly anggaran: AnggaranTahunanService,
    private readonly transisi: TransisiTahunanService,
  ) {}

  @Get(':year')
  @Butuh('lihat_anggaran')
  ringkas(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    return this.anggaran.ringkas(year, penonton(p));
  }

  /** US-85 — Target Penjualan satu nilai per tahun; hanya Direktur (Sprint 14, keputusan 1). */
  @Put(':year/sales-target')
  @Butuh('isi_target_penjualan')
  @ButuhKeadaan({
    dokumen: 'anggaran_tahunan',
    sumber: { dari: 'param', kunci: 'year' },
  })
  async ubahTarget(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: DtoTargetPenjualan,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.anggaran.ubahTarget(year, dto.nilai, aktor(p));
    return this.anggaran.ringkas(year, penonton(p));
  }

  @Post(':year/submit')
  @HttpCode(200)
  @Butuh('ajukan_dokumen')
  @ButuhKeadaan({
    dokumen: 'anggaran_tahunan',
    sumber: { dari: 'param', kunci: 'year' },
    keadaan: ['draf'],
  })
  async ajukan(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.transisi.ajukan(year, aktor(p));
    return this.anggaran.ringkas(year, penonton(p));
  }

  @Post(':year/approve')
  @HttpCode(200)
  @Butuh('setujui_tahunan_tahap1', 'setujui_tahunan_tahap2')
  @ButuhKeadaan(KEADAAN_DIAJUKAN)
  async setujui(
    @Param('year', ParseIntPipe) year: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.transisi.setujui(year, pemutus(p));
    return this.anggaran.ringkas(year, penonton(p));
  }

  @Post(':year/reject')
  @HttpCode(200)
  @Butuh('setujui_tahunan_tahap1', 'setujui_tahunan_tahap2')
  @ButuhKeadaan(KEADAAN_DIAJUKAN)
  async tolak(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: DtoTolak,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.transisi.tolak(year, pemutus(p), dto.alasan);
    return this.anggaran.ringkas(year, penonton(p));
  }

  @Post(':year/close')
  @HttpCode(200)
  @Butuh('tutup_dokumen')
  @ButuhKeadaan({
    dokumen: 'anggaran_tahunan',
    sumber: { dari: 'param', kunci: 'year' },
    keadaan: ['berlaku'],
  })
  async tutup(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: DtoTutup,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.transisi.tutup(year, aktor(p), dto.catatan);
    return this.anggaran.ringkas(year, penonton(p));
  }

  @Post(':year/reopen')
  @HttpCode(200)
  @Butuh('buka_kembali_dokumen')
  @ButuhKeadaan({
    dokumen: 'anggaran_tahunan',
    sumber: { dari: 'param', kunci: 'year' },
    keadaan: ['ditutup'],
  })
  async bukaKembali(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: DtoBukaKembali,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranTahunan> {
    await this.transisi.bukaKembali(year, aktor(p), dto.alasan);
    return this.anggaran.ringkas(year, penonton(p));
  }
}
