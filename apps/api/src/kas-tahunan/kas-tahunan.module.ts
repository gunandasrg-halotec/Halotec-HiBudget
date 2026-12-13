import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { KasTahunanController } from './kas-tahunan.controller.js';
import { KasTahunanService } from './kas-tahunan.service.js';
import { PiutangKasService } from './piutang.js';
import { RencanaInvoiceController } from './rencana-invoice.controller.js';
import { RencanaInvoiceService } from './rencana-invoice.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [KasTahunanController, RencanaInvoiceController],
  providers: [KasTahunanService, PiutangKasService, RencanaInvoiceService],
  exports: [KasTahunanService],
})
export class KasTahunanModule {}
