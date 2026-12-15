/**
 * API-06 — daftar akun (US-14, FR-02, FR-05a).
 *
 * `PATCH /accounts/:id/location` adalah rute bercakupan pertama (SRS-S05): pengguna
 * bercakupan Medan/Jakarta hanya boleh menyentuh akun berlokasi sama, dan akun `bersama`
 * hanya pengguna bercakupan Semua unit (K-29, K-30). Ini menutup uji negatif US-10.
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { peranAktor, type KodeLokasiAkun, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhCakupanAkun } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoImporCoa, DtoSaringanAkun, DtoUbahLokasi } from './dto.js';
import { ImporCoaService, type HasilImporCoa } from './impor-coa.service.js';
import { AkunService, type DaftarAkun, type RingkasanAkun } from './akun.service.js';

@Controller('accounts')
export class AkunController {
  constructor(
    private readonly akun: AkunService,
    private readonly imporCoa: ImporCoaService,
  ) {}

  @Get()
  @Butuh('lihat_anggaran')
  daftar(@Query() saringan: DtoSaringanAkun): Promise<DaftarAkun> {
    return this.akun.daftar(saringan);
  }

  @Patch(':id/location')
  @Butuh('kelola_lokasi_akun')
  @ButuhCakupanAkun({ dari: 'param', kunci: 'id' })
  ubahLokasi(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() badan: DtoUbahLokasi,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ): Promise<RingkasanAkun> {
    return this.akun.ubahLokasi(id, badan.location as KodeLokasiAkun, {
      id: aktor.sub,
      peran: peranAktor(aktor.peran as KodePeran[], aktor.super),
    });
  }

  /**
   * Impor Daftar Akun dari berkas ekspor Jurnal (`.xlsx`, base64). `terapkan: false` hanya
   * memeriksa dan mengembalikan pratinjau; `terapkan: true` menulis COA dalam satu transaksi.
   * Hak sama dengan sinkronisasi Jurnal (`picu_sinkronisasi`): COA adalah salinan data Jurnal.
   */
  @Post('import')
  @HttpCode(200)
  @Butuh('picu_sinkronisasi')
  impor(@Body() b: DtoImporCoa, @PenggunaSaatIni() aktor: MuatanAkses): Promise<HasilImporCoa> {
    return this.imporCoa.impor(b.isi, b.terapkan, {
      id: aktor.sub,
      peran: peranAktor(aktor.peran as KodePeran[], aktor.super),
    });
  }
}
