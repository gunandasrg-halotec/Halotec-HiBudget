import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { BarisManualKasController } from './baris-manual.controller.js';
import { BarisManualKasService } from './baris-manual.js';
import { KasTahunanController } from './kas-tahunan.controller.js';
import { KasTahunanService } from './kas-tahunan.service.js';
import { PiutangKasService } from './piutang.js';
import { HutangKasService } from './hutang.js';
import { TarikAgingService } from './tarik-aging.js';
import { RencanaInvoiceController } from './rencana-invoice.controller.js';
import { RencanaInvoiceService } from './rencana-invoice.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [KasTahunanController, RencanaInvoiceController, BarisManualKasController],
  providers: [
    KasTahunanService,
    PiutangKasService,
    HutangKasService,
    TarikAgingService,
    RencanaInvoiceService,
    BarisManualKasService,
  ],
  exports: [KasTahunanService],
})
export class KasTahunanModule {}
