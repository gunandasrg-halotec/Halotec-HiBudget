/**
 * API-06 — daftar akun (US-14, FR-02, FR-05a).
 *
 * `PATCH /accounts/:id/location` adalah rute bercakupan pertama (SRS-S05): pengguna
 * bercakupan Medan/Jakarta hanya boleh menyentuh akun berlokasi sama, dan akun `bersama`
 * hanya pengguna bercakupan Semua unit (K-29, K-30). Ini menutup uji negatif US-10.
 */
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { peranAktor, type KodeLokasiAkun, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhCakupanAkun } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { DtoSaringanAkun, DtoUbahLokasi } from './dto.js';
import { AkunService, type DaftarAkun, type RingkasanAkun } from './akun.service.js';

@Controller('accounts')
export class AkunController {
  constructor(private readonly akun: AkunService) {}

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
}
