/**
 * API-09 aturan waktu kas dan API-10 aturan penagihan (US-18, FR-17a, FR-18).
 *
 * Melihat: seluruh peran. Mengubah: Asisten Manajer Finance (SRS §6.2 "Mengelola aturan
 * waktu kas"), Direktur lewat Super User.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  peranAktor,
  type KategoriPendapatan,
  type KodePeran,
  type WaktuKas,
} from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoTahunQuery, DtoTambahAturan, DtoUbahAturan, DtoUbahTagih } from './dto.js';
import {
  AturanKasService,
  type Aktor,
  type AturanTagihTahun,
  type DaftarAturan,
  type RingkasanAturan,
} from './aturan-kas.service.js';

function aktorDari(m: MuatanAkses): Aktor {
  return { id: m.sub, peran: peranAktor(m.peran as KodePeran[], m.super) };
}

@Controller()
export class AturanKasController {
  constructor(private readonly aturan: AturanKasService) {}

  @Get('cash-rules')
  @Butuh('lihat_anggaran')
  daftar(): Promise<DaftarAturan> {
    return this.aturan.daftar();
  }

  /** API-09 `GET /cash-rules/uncovered` — akun biaya yang belum tercakup (RUL-06). */
  @Get('cash-rules/uncovered')
  @Butuh('lihat_anggaran')
  async belumTercakup() {
    return (await this.aturan.daftar()).belumTercakup;
  }

  @Post('cash-rules')
  @Butuh('kelola_aturan_waktu_kas')
  tambah(@Body() b: DtoTambahAturan, @PenggunaSaatIni() a: MuatanAkses): Promise<RingkasanAturan> {
    return this.aturan.tambah({ ...b, timing: b.timing as WaktuKas }, aktorDari(a));
  }

  @Patch('cash-rules/:id')
  @Butuh('kelola_aturan_waktu_kas')
  ubah(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() b: DtoUbahAturan,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanAturan> {
    return this.aturan.ubah(id, { ...b, timing: b.timing as WaktuKas | undefined }, aktorDari(a));
  }

  @Delete('cash-rules/:id')
  @Butuh('kelola_aturan_waktu_kas')
  hapus(@Param('id', new ParseUUIDPipe()) id: string, @PenggunaSaatIni() a: MuatanAkses) {
    return this.aturan.hapus(id, aktorDari(a));
  }

  @Get('revenue-collection-rules')
  @Butuh('lihat_anggaran')
  daftarTagih(@Query() q: DtoTahunQuery): Promise<AturanTagihTahun> {
    return this.aturan.daftarTagih(q.year);
  }

  @Patch('revenue-collection-rules')
  @Butuh('kelola_aturan_waktu_kas')
  @ButuhKeadaan({ dokumen: 'tahun_anggaran', sumber: { dari: 'body', kunci: 'year' } })
  ubahTagih(@Body() b: DtoUbahTagih, @PenggunaSaatIni() a: MuatanAkses): Promise<AturanTagihTahun> {
    return this.aturan.ubahTagih(
      b.year,
      b.category as KategoriPendapatan,
      b.timing as WaktuKas,
      aktorDari(a),
    );
  }
}
