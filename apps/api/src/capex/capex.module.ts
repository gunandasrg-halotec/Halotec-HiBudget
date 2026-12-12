import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { CapexController } from './capex.controller.js';
import { CapexService } from './capex.service.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [CapexController],
  providers: [CapexService],
})
export class CapexModule {}
