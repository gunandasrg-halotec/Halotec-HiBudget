/**
 * Titik akhir administrasi pengguna (US-09, API-04, FR-44b).
 *
 * Seluruhnya tertutup untuk Admin; Direktur lolos karena Super User (K-31, SRS-S08).
 * Penegakan peran × cakupan yang lengkap menyusul di US-10.
 */
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { peranAktor, type KodeCakupan, type KodePeran } from '@hibudget/shared';
import {
  PenggunaService,
  type Aktor,
  type DaftarPengguna,
  type RingkasanPengguna,
} from './pengguna.service.js';
import { DtoTambahPengguna, DtoUbahCakupan, DtoUbahPeran, DtoUbahStatus } from './dto.js';
import { UndanganService } from '../undangan/undangan.service.js';
import { PenggunaSaatIni } from '../auth/publik.decorator.js';
import { Butuh } from '../akses/dekorator.js';
import type { MuatanAkses } from '../auth/auth.service.js';

function aktorDari(muatan: MuatanAkses): Aktor {
  // Peran pelaku dipilih pasti, dengan peran Super User selalu menang (SRS-S08).
  return { id: muatan.sub, peran: peranAktor(muatan.peran as KodePeran[], muatan.super) };
}

// Matriks hak akses SRS §6.2: "Pengguna, peran, dan cakupan" — Direktur dan Admin.
@Butuh('kelola_pengguna')
@Controller('users')
export class PenggunaController {
  constructor(
    private readonly pengguna: PenggunaService,
    private readonly undangan: UndanganService,
  ) {}

  /** API-04 `GET /users` — daftar pengguna beserta peringatan peran tanpa pengguna aktif. */
  @Get()
  daftar(): Promise<DaftarPengguna> {
    return this.pengguna.daftar();
  }

  /** API-04 `POST /users` — menambah pengguna; tautan undangan langsung dikirim (FR-44d). */
  @Post()
  async tambah(@Body() badan: DtoTambahPengguna, @PenggunaSaatIni() aktor: MuatanAkses) {
    const hasil = await this.pengguna.tambah(
      {
        nama: badan.nama,
        email: badan.email,
        peran: badan.peran as KodePeran[],
        cakupan: badan.cakupan as KodeCakupan,
      },
      aktorDari(aktor),
    );

    return {
      pengguna: hasil.pengguna,
      undangan: {
        kedaluwarsa: hasil.undangan.kedaluwarsa.toISOString(),
        tautan: hasil.undangan.tautan,
      },
    };
  }

  /** API-04 `PATCH /users/:id/roles`. */
  @Patch(':id/roles')
  ubahPeran(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() badan: DtoUbahPeran,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ): Promise<RingkasanPengguna> {
    return this.pengguna.ubahPeran(id, badan.peran as KodePeran[], aktorDari(aktor));
  }

  /** API-04 `PATCH /users/:id/scope` (FR-44a, K-30). */
  @Patch(':id/scope')
  ubahCakupan(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() badan: DtoUbahCakupan,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ): Promise<RingkasanPengguna> {
    return this.pengguna.ubahCakupan(id, badan.cakupan as KodeCakupan, aktorDari(aktor));
  }

  /** API-04 `PATCH /users/:id/status` — nonaktifkan atau aktifkan kembali. */
  @Patch(':id/status')
  ubahStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() badan: DtoUbahStatus,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ): Promise<RingkasanPengguna> {
    return this.pengguna.ubahStatus(id, badan.status, aktorDari(aktor));
  }

  /**
   * Mengirim tautan setel ulang kata sandi dari layar Pengguna & Peran.
   *
   * Mockup menyediakan tindakan ini untuk pengguna aktif (FR-44d); SRS API-04a baru
   * menyebut jalur publik `POST /auth/forgot-password`. Lihat
   * `DOCS/issues/2026-12-12_setel-ulang-dari-layar-admin.md`. Yang dikirim tetap
   * tautan, bukan kata sandi — Admin tidak pernah mengetahui kata sandi siapa pun (K-37).
   */
  @HttpCode(200)
  @Post(':id/reset-password')
  async setelUlang(
    @Param('id', new ParseUUIDPipe()) id: string,
    @PenggunaSaatIni() aktor: MuatanAkses,
  ) {
    const hasil = await this.undangan.kirim(id, 'setel_ulang', aktorDari(aktor));
    return { kedaluwarsa: hasil.kedaluwarsa.toISOString(), tautan: hasil.tautan };
  }
}
