import { Global, Module } from '@nestjs/common';
import { SALURAN_NOTIFIKASI, SaluranLog } from './saluran.js';

@Global()
@Module({
  providers: [SaluranLog, { provide: SALURAN_NOTIFIKASI, useExisting: SaluranLog }],
  exports: [SALURAN_NOTIFIKASI],
})
export class NotifikasiModule {}
