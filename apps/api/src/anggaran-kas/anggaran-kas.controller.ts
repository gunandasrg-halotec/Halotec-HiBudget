/**
 * API-22 `GET /cash/:year/:month` — ringkasan dokumen, status, dan hak (US-30; baris menyusul US-42).
 * API-25 `POST /cash/:year/:month/submit | approve | reject` — persetujuan paralel (US-30, K-12).
 * API-25 `POST /cash/:year/:month/close` — menutup dokumen disetujui (US-31, FR-23c, K-20, K-21).
 * API-25 `POST /cash/:year/:month/reopen` — membuka kembali dokumen ditutup, khusus Direktur,
 * alasan wajib (US-32, FR-23c, K-20).
 */
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  AnggaranKasService,
  type PenontonKas,
  type RingkasanAnggaranKas,
} from './anggaran-kas.service.js';
import type { RincianAnggaranKas } from './tipe.js';
import { galat } from '../galat.js';
import { namaBerkas, susunLembar } from './ekspor.js';
import { lembarPdf } from './ekspor-pdf.js';
import { lembarXlsx } from './ekspor-xlsx.js';
import { BarisKasBulananService } from './baris.service.js';
import { BangkitKasService } from './bangkit.service.js';
import { TransisiKasService, type AktorKas } from './transisi.service.js';
import {
  DtoBukaKembaliKas,
  DtoTambahBarisKasBulanan,
  DtoTolakKas,
  DtoTutupKas,
  DtoUbahNilaiKas,
} from './dto.js';

function penonton(p: MuatanAkses): PenontonKas {
  return { peran: p.peran as KodePeran[], super: p.super };
}

function aktor(p: MuatanAkses): AktorKas {
  const peran = p.peran as KodePeran[];
  return { id: p.sub, peran, super: p.super, peranAudit: peranAktor(peran, p.super) };
}

@Controller('cash')
export class AnggaranKasController {
  constructor(
    private readonly anggaran: AnggaranKasService,
    private readonly transisi: TransisiKasService,
    private readonly bangkit: BangkitKasService,
    private readonly baris: BarisKasBulananService,
  ) {}

  @Get(':year/:month')
  @Butuh('lihat_anggaran')
  async ringkas(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RincianAnggaranKas> {
    return this.anggaran.rinci(year, month, penonton(p));
  }

  /** API-26 — lembar kas PDF/XLSX dengan kolom tanda tangan GAF Manajer (US-46, FR-23, K-22). */
  @Get(':year/:month/export')
  @Butuh('lihat_anggaran')
  async ekspor(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Query('format') format: string | undefined,
    @PenggunaSaatIni() p: MuatanAkses,
    @Res({ passthrough: true }) balas: FastifyReply,
  ): Promise<StreamableFile> {
    if (format !== 'pdf' && format !== 'xlsx') {
      throw new BadRequestException(galat('ERR-01', 'Format ekspor harus pdf atau xlsx.'));
    }
    const rinci = await this.anggaran.rinci(year, month, penonton(p));
    const lembar = susunLembar(rinci, new Date());
    const isi = format === 'pdf' ? await lembarPdf(lembar) : await lembarXlsx(lembar);
    balas.header(
      'Content-Type',
      format === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    balas.header(
      'Content-Disposition',
      `attachment; filename="${namaBerkas(year, month, format)}"`,
    );
    return new StreamableFile(isi);
  }

  /** US-42 — membuat dokumen draf bulan itu (FR-15). */
  @Post(':year/:month')
  @Butuh('isi_anggaran_kas')
  async buat(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RincianAnggaranKas> {
    await this.anggaran.buat(year, month, aktor(p));
    return this.anggaran.rinci(year, month, penonton(p));
  }

  /** API-23 — membangkitkan baris turunan dari kas tahunan (RUL-14); membuat dokumen bila belum ada. */
  @Post(':year/:month/generate')
  @HttpCode(200)
  @Butuh('isi_anggaran_kas')
  async bangkitkan(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RincianAnggaranKas> {
    await this.bangkit.bangkitkan(year, month, aktor(p));
    return this.anggaran.rinci(year, month, penonton(p));
  }

  /** API-24 PATCH — mengisi nilai per minggu (US-44). */
  @Patch(':year/:month/lines')
  @Butuh('isi_anggaran_kas')
  async ubahNilai(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Body() badan: DtoUbahNilaiKas,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RincianAnggaranKas> {
    await this.baris.ubah(year, month, badan.perubahan, aktor(p));
    return this.anggaran.rinci(year, month, penonton(p));
  }

  /** API-24 POST — menambah baris manual (US-44). */
  @Post(':year/:month/lines')
  @Butuh('isi_anggaran_kas')
  async tambahBaris(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Body() badan: DtoTambahBarisKasBulanan,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RincianAnggaranKas> {
    await this.baris.tambah(year, month, badan, aktor(p));
    return this.anggaran.rinci(year, month, penonton(p));
  }

  /** API-24 DELETE — menghapus baris manual (US-44). */
  @Delete(':year/:month/lines/:id')
  @Butuh('isi_anggaran_kas')
  async hapusBaris(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Param('id', new ParseUUIDPipe()) id: string,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RincianAnggaranKas> {
    await this.baris.hapus(year, month, id, aktor(p));
    return this.anggaran.rinci(year, month, penonton(p));
  }

  @Post(':year/:month/submit')
  @HttpCode(200)
  @Butuh('ajukan_dokumen')
  async ajukan(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranKas> {
    await this.transisi.ajukan(year, month, aktor(p));
    return this.anggaran.ringkas(year, month, penonton(p));
  }

  @Post(':year/:month/approve')
  @HttpCode(200)
  @Butuh('setujui_kas')
  async setujui(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranKas> {
    await this.transisi.setujui(year, month, aktor(p));
    return this.anggaran.ringkas(year, month, penonton(p));
  }

  @Post(':year/:month/reject')
  @HttpCode(200)
  @Butuh('setujui_kas')
  async tolak(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Body() badan: DtoTolakKas,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranKas> {
    await this.transisi.tolak(year, month, aktor(p), badan.alasan);
    return this.anggaran.ringkas(year, month, penonton(p));
  }

  @Post(':year/:month/close')
  @HttpCode(200)
  @Butuh('tutup_dokumen')
  async tutup(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Body() badan: DtoTutupKas,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranKas> {
    await this.transisi.tutup(year, month, aktor(p), badan.catatan);
    return this.anggaran.ringkas(year, month, penonton(p));
  }

  @Post(':year/:month/reopen')
  @HttpCode(200)
  @Butuh('buka_kembali_dokumen')
  async bukaKembali(
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Body() badan: DtoBukaKembaliKas,
    @PenggunaSaatIni() p: MuatanAkses,
  ): Promise<RingkasanAnggaranKas> {
    await this.transisi.bukaKembali(year, month, aktor(p), badan.alasan);
    return this.anggaran.ringkas(year, month, penonton(p));
  }
}
