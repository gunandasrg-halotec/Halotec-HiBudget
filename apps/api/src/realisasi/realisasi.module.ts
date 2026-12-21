import { Global, Module } from '@nestjs/common';
import { GerbangRealisasiController } from './gerbang.controller.js';
import { GerbangRealisasiService } from './gerbang.service.js';
import { SalinanRealisasiService } from './salinan.service.js';
import { PemetaanProdukService } from './pemetaan.service.js';
import { AktualProyekService } from './aktual-proyek.service.js';

/** Realisasi dari Jurnal: gerbang (US-50), salinan (US-49), sinkronisasi (US-48). */
@Global()
@Module({
  controllers: [GerbangRealisasiController],
  providers: [
    GerbangRealisasiService,
    SalinanRealisasiService,
    PemetaanProdukService,
    AktualProyekService,
  ],
  exports: [
    GerbangRealisasiService,
    SalinanRealisasiService,
    PemetaanProdukService,
    AktualProyekService,
  ],
})
export class RealisasiModule {}
