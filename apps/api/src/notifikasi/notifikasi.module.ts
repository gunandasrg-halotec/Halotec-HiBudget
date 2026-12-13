import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SALURAN_NOTIFIKASI } from './saluran.js';
import { pilihSaluran } from './saluran-surel.js';
import { PEMBERITAHU_STATUS } from './pemberitahu.js';
import { PemberitahuSurel } from './pemberitahu-surel.js';

/**
 * Modul notifikasi (FR-28, ENT-34). `SALURAN_NOTIFIKASI` adalah antarmuka
 * `NotificationChannel`: SMTP bila `SMTP_HOST` diisi, log server bila tidak (US-61).
 */
@Global()
@Module({
  providers: [
    { provide: SALURAN_NOTIFIKASI, inject: [ConfigService], useFactory: pilihSaluran },
    PemberitahuSurel,
    { provide: PEMBERITAHU_STATUS, useExisting: PemberitahuSurel },
  ],
  exports: [SALURAN_NOTIFIKASI, PEMBERITAHU_STATUS],
})
export class NotifikasiModule {}
