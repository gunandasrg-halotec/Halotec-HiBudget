/**
 * Uji rangkaian modul dan penjaga (US-10).
 *
 * Penjaga dipasang lewat `APP_GUARD` di `AksesModule`. Uji ini merangkai `AppModule`
 * seutuhnya sehingga kesalahan ketergantungan pada penjaga mana pun ketahuan tanpa
 * perlu basis data. Urutan jalannya penjaga dibuktikan uji e2e: pengguna yang sudah
 * masuk mendapat 200, bukan 403 — yang hanya mungkin bila `PenjagaSesi` berjalan
 * lebih dulu dan mengisi profil permintaan.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { AppModule } from '../app.module.js';
import { PenjagaKemampuan } from './penjaga-kemampuan.js';
import { PenjagaCakupan } from './penjaga-cakupan.js';
import { PenjagaKeadaanDokumen } from './penjaga-keadaan-dokumen.js';

let modul: TestingModule;

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'rahasia-uji-yang-cukup-panjang-untuk-lolos-pemeriksaan';
  process.env.DATABASE_URL ??= 'postgresql://hibudget:hibudget@127.0.0.1:5432/hibudget';
  // `compile()` merangkai tanpa menjalankan kait daur hidup, jadi tidak ada sambungan
  // ke basis data di sini.
  modul = await Test.createTestingModule({ imports: [AppModule] }).compile();
}, 60_000);

describe('rangkaian AppModule', () => {
  it('merangkai seluruh modul aplikasi tanpa galat ketergantungan', () => {
    expect(modul).toBeDefined();
  });

  it('ketiga penjaga akses dapat dirangkai beserta ketergantungannya', () => {
    // `PenjagaSesi` hanya terdaftar sebagai APP_GUARD, sehingga tidak dapat diambil
    // lewat kelasnya; rangkaian di atas sudah membuktikan ketergantungannya terpenuhi.
    expect(modul.get(PenjagaKemampuan, { strict: false })).toBeInstanceOf(PenjagaKemampuan);
    expect(modul.get(PenjagaCakupan, { strict: false })).toBeInstanceOf(PenjagaCakupan);
    expect(modul.get(PenjagaKeadaanDokumen, { strict: false })).toBeInstanceOf(
      PenjagaKeadaanDokumen,
    );
  });
});
