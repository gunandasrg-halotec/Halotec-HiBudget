import { Module } from '@nestjs/common';
import { KasTahunanModule } from '../kas-tahunan/kas-tahunan.module.js';
import { AnggaranKasController } from './anggaran-kas.controller.js';
import { AnggaranKasService } from './anggaran-kas.service.js';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { BarisKasBulananService } from './baris.service.js';
import { BangkitKasService } from './bangkit.service.js';
import { TransisiKasService } from './transisi.service.js';

/** Anggaran kas bulanan (ENT-20, API-22, API-25). US-30: persetujuan paralel. */
@Module({
  imports: [KasTahunanModule, AnggaranTahunanModule],
  controllers: [AnggaranKasController],
  providers: [AnggaranKasService, TransisiKasService, BangkitKasService, BarisKasBulananService],
  exports: [AnggaranKasService],
})
export class AnggaranKasModule {}
