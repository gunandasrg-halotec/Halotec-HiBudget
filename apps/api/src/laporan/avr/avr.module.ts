import { Module } from '@nestjs/common';
import { LaporanModule } from '../laporan.module.js';
import { AvrController } from './avr.controller.js';
import { AvrService } from './avr.service.js';

@Module({
  imports: [LaporanModule],
  controllers: [AvrController],
  providers: [AvrService],
  exports: [AvrService],
})
export class AvrModule {}
