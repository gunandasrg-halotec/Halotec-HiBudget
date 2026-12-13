import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { CapexController, NilaiCapexController } from './capex.controller.js';
import { CapexService } from './capex.service.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [CapexController, NilaiCapexController],
  providers: [CapexService],
})
export class CapexModule {}
