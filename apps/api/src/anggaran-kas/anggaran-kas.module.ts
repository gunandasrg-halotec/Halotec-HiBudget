import { Module } from '@nestjs/common';
import { KasTahunanModule } from '../kas-tahunan/kas-tahunan.module.js';
import { AnggaranKasController } from './anggaran-kas.controller.js';
import { AnggaranKasService } from './anggaran-kas.service.js';
import { TransisiKasService } from './transisi.service.js';

/** Anggaran kas bulanan (ENT-20, API-22, API-25). US-30: persetujuan paralel. */
@Module({
  imports: [KasTahunanModule],
  controllers: [AnggaranKasController],
  providers: [AnggaranKasService, TransisiKasService],
  exports: [AnggaranKasService],
})
export class AnggaranKasModule {}
