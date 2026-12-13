import { Global, Module } from '@nestjs/common';
import { GerbangRealisasiController } from './gerbang.controller.js';
import { GerbangRealisasiService } from './gerbang.service.js';
import { SalinanRealisasiService } from './salinan.service.js';

/** Realisasi dari Jurnal: gerbang (US-50), salinan (US-49), sinkronisasi (US-48). */
@Global()
@Module({
  controllers: [GerbangRealisasiController],
  providers: [GerbangRealisasiService, SalinanRealisasiService],
  exports: [GerbangRealisasiService, SalinanRealisasiService],
})
export class RealisasiModule {}
