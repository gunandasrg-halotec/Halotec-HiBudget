/**
 * API-07 — master proyek (US-15, FR-03, FR-04).
 *
 * Melihat: seluruh peran. Menambah dan mengubah: Asisten Manajer Finance (SRS §6.2 "Master
 * proyek"), Direktur lewat Super User; hanya selama tahun anggarannya dapat disunting
 * (mockup `annualLocked`, SRS-S06).
 */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { peranAktor, type KategoriPendapatan, type KodePeran } from '@hibudget/shared';
import { Butuh, ButuhKeadaan } from '../akses/dekorator.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';
import {
  DtoHppProyek,
  DtoNilaiProyek,
  DtoPetaJenis,
  DtoSaringanProyek,
  DtoTambahProyek,
  DtoUbahKategori,
  DtoUbahProyek,
} from './dto.js';
import {
  ProyekService,
  type Aktor,
  type DaftarProyek,
  type RingkasanProyek,
} from './proyek.service.js';
import { KategoriProyekService } from './kategori-proyek.service.js';

function aktorDari(m: MuatanAkses): Aktor {
  return { id: m.sub, peran: peranAktor(m.peran as KodePeran[], m.super) };
}

@Controller('projects')
export class ProyekController {
  constructor(
    private readonly proyek: ProyekService,
    private readonly kategori: KategoriProyekService,
  ) {}

  @Get()
  @Butuh('lihat_anggaran')
  daftar(@Query() q: DtoSaringanProyek): Promise<DaftarProyek> {
    return this.proyek.daftar(q.year);
  }

  /** US-97 — pemetaan jenis proyek → akun penjualan (konfigurasi). */
  @Get('types')
  @Butuh('lihat_anggaran')
  jenis() {
    return this.proyek.petaJenis();
  }

  @Put('types/:jenis')
  @Butuh('kelola_master')
  petakanJenis(
    @Param('jenis') jenis: string,
    @Body() b: DtoPetaJenis,
    @PenggunaSaatIni() a: MuatanAkses,
  ) {
    return this.proyek.setPetaJenis(jenis, b.revenueAccountId, aktorDari(a));
  }

  @Post()
  @Butuh('kelola_master')
  @ButuhKeadaan({ dokumen: 'tahun_anggaran', sumber: { dari: 'body', kunci: 'year' } })
  tambah(@Body() b: DtoTambahProyek, @PenggunaSaatIni() a: MuatanAkses): Promise<RingkasanProyek> {
    return this.proyek.tambah(
      {
        bulan: b.bulan,
        hpp: b.hpp,
        year: b.year,
        client: b.client,
        projectType: b.projectType,
        ...(b.tahun !== undefined ? { tahun: b.tahun } : {}),
        name: b.name,
        category: b.category as KategoriPendapatan,
        ...(b.revenueAccountId ? { revenueAccountId: b.revenueAccountId } : {}),
        jurnalProductName: b.jurnalProductName ?? null,
      },
      aktorDari(a),
    );
  }

  @Patch(':id')
  @Butuh('kelola_master')
  ubah(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() b: DtoUbahProyek,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanProyek> {
    return this.proyek.ubah(id, b, aktorDari(a));
  }

  /** API-07 `PATCH /projects/:id/category` — kategori per tahun anggaran (FR-04, K-26). */
  @Patch(':id/category')
  @Butuh('kelola_master')
  @ButuhKeadaan({ dokumen: 'tahun_anggaran', sumber: { dari: 'body', kunci: 'year' } })
  ubahKategori(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() b: DtoUbahKategori,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanProyek> {
    return this.kategori.pindahkan(id, b.year, b.category as KategoriPendapatan, aktorDari(a));
  }

  /**
   * Nilai proyek per bulan (US-16, ENT-09, FR-04a). Sumber rencana penjualan bulanan (US-86);
   * hak: Asisten Manajer Finance, GAF Manajer, Direktur.
   */
  @Patch(':id/budget')
  @Butuh('ubah_nilai_proyek')
  @ButuhKeadaan({ dokumen: 'tahun_anggaran', sumber: { dari: 'body', kunci: 'year' } })
  isiNilai(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() b: DtoNilaiProyek,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanProyek> {
    return this.proyek.isiNilai(id, b.year, b.bulan, aktorDari(a));
  }

  /**
   * API-48 — HPP proyek per akun HPP × bulan (US-92, ENT-09a, K-58). Sumber proyeksi HPP
   * dokumen tahunan; hak `ubah_hpp_proyek` (K1: AMF, GAF Manajer, Direktur).
   */
  @Patch(':id/cost')
  @Butuh('ubah_hpp_proyek')
  @ButuhKeadaan({ dokumen: 'tahun_anggaran', sumber: { dari: 'body', kunci: 'year' } })
  isiHpp(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() b: DtoHppProyek,
    @PenggunaSaatIni() a: MuatanAkses,
  ): Promise<RingkasanProyek> {
    return this.proyek.isiHpp(id, b.year, b.baris, aktorDari(a));
  }
}
