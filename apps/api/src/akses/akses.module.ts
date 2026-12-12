/**
 * Penegakan hak akses menyeluruh (US-10, SRS-S05, SRS-S06, SRS-S08).
 *
 * Ketiga penjaga dipasang menyeluruh dan tidak melakukan apa pun pada titik akhir yang
 * tidak memakai dekoratornya, sehingga titik akhir baru cukup menambahkan `@Butuh(...)`,
 * `@ButuhCakupanAkun(...)`, atau `@ButuhKeadaan(...)` tanpa mendaftarkan penjaga lagi.
 *
 * Urutannya: `PenjagaSesi` (AuthModule) lebih dulu — siapa Anda — baru ketiganya:
 * kemampuan (boleh tindakan ini?), cakupan (boleh akun ini?), keadaan dokumen
 * (boleh sekarang?).
 */
import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PenjagaKemampuan } from './penjaga-kemampuan.js';
import { PenjagaCakupan } from './penjaga-cakupan.js';
import { PenjagaKeadaanDokumen } from './penjaga-keadaan-dokumen.js';

@Global()
@Module({
  providers: [
    { provide: APP_GUARD, useClass: PenjagaKemampuan },
    { provide: APP_GUARD, useClass: PenjagaCakupan },
    { provide: APP_GUARD, useClass: PenjagaKeadaanDokumen },
    PenjagaKemampuan,
    PenjagaCakupan,
    PenjagaKeadaanDokumen,
  ],
  exports: [PenjagaKemampuan, PenjagaCakupan, PenjagaKeadaanDokumen],
})
export class AksesModule {}
