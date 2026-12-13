import { Global, Module } from '@nestjs/common';
import { SALURAN_NOTIFIKASI, SaluranLog } from './saluran.js';
import { PEMBERITAHU_STATUS, PemberitahuLog } from './pemberitahu.js';

@Global()
@Module({
  providers: [
    SaluranLog,
    { provide: SALURAN_NOTIFIKASI, useExisting: SaluranLog },
    PemberitahuLog,
    { provide: PEMBERITAHU_STATUS, useExisting: PemberitahuLog },
  ],
  exports: [SALURAN_NOTIFIKASI, PEMBERITAHU_STATUS],
})
export class NotifikasiModule {}
