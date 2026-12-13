/**
 * API-08 `GET/POST/PATCH/DELETE /capex-items` — item aset CAPEX (US-17, FR-09, K-10).
 *
 * Melihat: seluruh peran. Menambah, mengubah, menghapus: Asisten Manajer Finance (mockup
 * `R()==='amf'||isSuper()`, SRS §6.2 "Master … aset"). Menambah dan menghapus mengubah nilai
 * dokumen anggaran tahunan, sehingga hanya selama dokumennya dapat disunting (BR-02).
 */
import {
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
} from '@nestjs/common';
import { peranAktor, type KategoriAset, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  DtoHapusCapex,
  DtoSaringanCapex,
  DtoTambahCapex,
  DtoUbahCapex,
  DtoUbahNilaiCapex,
} from './dto.js';
import {
  CapexService,
  type Aktor,
  type DaftarItemCapex,
  type RingkasanItemCapex,
} from './capex.service.js';

function aktorDari(m: MuatanAkses): Aktor {
  return { id: m.sub, peran: peranAktor(m.peran as KodePeran[], m.super) };
}

@Controller('capex-items')
export class CapexController {
  constructor(private readonly capex: CapexService) {}

  @Get()
  @Butuh('lihat_anggaran')
  daftar(@Query() q: DtoSaringanCapex): Promise<DaftarItemCapex> {
    return this.capex.daftar(q.year);
  }

  @Post()
  @Butuh('kelola_master')
  @ButuhKeadaan({ dokumen: 'anggaran_tahunan', sumber: { dari: 'body', kunci: 'year' } })
  tambah(
    @Body() b: DtoTambahCapex,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanItemCapex> {
    return this.capex.tambah({ ...b, category: b.category as KategoriAset }, aktorDari(a));
  }

  @Patch(':id')
  @Butuh('kelola_master')
  ubah(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() b: DtoUbahCapex,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanItemCapex> {
    return this.capex.ubah(
      id,
      { name: b.name, category: b.category as KategoriAset | undefined },
      aktorDari(a),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  @Butuh('kelola_master')
  @ButuhKeadaan({ dokumen: 'anggaran_tahunan', sumber: { dari: 'query', kunci: 'year' } })
  async hapus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() q: DtoHapusCapex,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<void> {
    await this.capex.hapus(id, q.year, aktorDari(a));
  }
}

/**
 * US-22 — `PATCH /annual/:year/capex`: sel CAPEX item × bulan pada tab CAPEX, padanan API-13
 * untuk ENT-16. Hanya penyusun utama (mockup `capexTab`), selama dokumen dapat disunting.
 */
@Controller('annual')
export class NilaiCapexController {
  constructor(private readonly capex: CapexService) {}

  @Patch(':year/capex')
  @Butuh('kelola_master')
  @ButuhKeadaan({ dokumen: 'anggaran_tahunan', sumber: { dari: 'param', kunci: 'year' } })
  ubahNilai(
    @Param('year', ParseIntPipe) year: number,
    @Body() b: DtoUbahNilaiCapex,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<{ diubah: number }> {
    return this.capex.ubahNilai(year, b.perubahan, aktorDari(a));
  }
}
