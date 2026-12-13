/**
 * API-34 `POST /imports/ledger`, API-35 `POST /imports/:id/apply` (US-64…US-66, FR-36a).
 * Titik akhir pendukung (tanpa nomor API di SRS): pratinjau/ubah pemetaan, riwayat, profil, batal.
 * Hak: `picu_sinkronisasi` (GAF Manajer, Asisten Manajer Finance, Admin; Direktur sebagai Super User).
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { peranAktor, type KodePeran } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import { skemaPemetaan } from './pemetaan.js';
import { ImporService, type AktorImpor } from './impor.service.js';

const skemaPeriode = z
  .object({
    tahun: z.coerce.number().int().min(2000).max(2100),
    dariBulan: z.coerce.number().int().min(1).max(12),
    sampaiBulan: z.coerce.number().int().min(1).max(12),
  })
  .refine((p) => p.dariBulan <= p.sampaiBulan, 'Bulan awal tidak boleh setelah bulan akhir.');

class DtoUnggah extends createZodDto(
  z.object({
    namaBerkas: z.string().trim().min(1).max(255),
    isi: z.string().min(1),
    pemetaan: skemaPemetaan.optional(),
    namaProfil: z.string().trim().min(1).max(80).optional(),
  }),
) {}

class DtoUbahImpor extends createZodDto(
  z.object({
    pemetaan: skemaPemetaan.optional(),
    periode: skemaPeriode.nullable().optional(),
    simpanProfil: z.string().trim().min(1).max(80).optional(),
  }),
) {}

function aktorDari(p: MuatanAkses): AktorImpor {
  return { id: p.sub, peranAudit: peranAktor(p.peran as KodePeran[], p.super) };
}

@Controller('imports')
export class ImporController {
  constructor(private readonly impor: ImporService) {}

  @Post('ledger')
  @Butuh('picu_sinkronisasi')
  unggah(@Body() b: DtoUnggah, @PenggunaSaatIni() p: MuatanAkses) {
    return this.impor.unggah(b, aktorDari(p));
  }

  @Get()
  @Butuh('picu_sinkronisasi')
  riwayat() {
    return this.impor.riwayat();
  }

  @Get('profiles')
  @Butuh('picu_sinkronisasi')
  profil() {
    return this.impor.profil();
  }

  @Get(':id')
  @Butuh('picu_sinkronisasi')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.impor.detail(id);
  }

  @Patch(':id')
  @Butuh('picu_sinkronisasi')
  ubah(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: DtoUbahImpor,
    @PenggunaSaatIni() p: MuatanAkses,
  ) {
    return this.impor.ubah(id, b, aktorDari(p));
  }

  @Post(':id/apply')
  @HttpCode(200)
  @Butuh('picu_sinkronisasi')
  terapkan(@Param('id', ParseUUIDPipe) id: string, @PenggunaSaatIni() p: MuatanAkses) {
    return this.impor.terapkan(id, aktorDari(p));
  }

  @Delete(':id')
  @HttpCode(204)
  @Butuh('picu_sinkronisasi')
  async batal(@Param('id', ParseUUIDPipe) id: string, @PenggunaSaatIni() p: MuatanAkses) {
    await this.impor.batal(id, aktorDari(p));
  }
}
