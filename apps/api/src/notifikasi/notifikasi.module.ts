import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SALURAN_NOTIFIKASI } from './saluran.js';
import { pilihSaluran } from './saluran-surel.js';
import { PEMBERITAHU_STATUS } from './pemberitahu.js';
import { PemberitahuSurel } from './pemberitahu-surel.js';
import { LoncengController } from './lonceng.controller.js';
import { LoncengService } from './lonceng.service.js';

/**
 * Modul notifikasi (FR-28, ENT-34). `SALURAN_NOTIFIKASI` adalah antarmuka
 * `NotificationChannel`: SMTP bila `SMTP_HOST` diisi, log server bila tidak (US-61).
 * Lonceng dalam aplikasi dibaca lewat API-37 (US-62).
 */
@Global()
@Module({
  controllers: [LoncengController],
  providers: [
    LoncengService,
    { provide: SALURAN_NOTIFIKASI, inject: [ConfigService], useFactory: pilihSaluran },
    PemberitahuSurel,
    { provide: PEMBERITAHU_STATUS, useExisting: PemberitahuSurel },
  ],
  exports: [SALURAN_NOTIFIKASI, PEMBERITAHU_STATUS],
})
export class NotifikasiModule {}
