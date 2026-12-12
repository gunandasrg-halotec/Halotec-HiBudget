import { Module } from '@nestjs/common';
import { AnggaranTahunanController } from './anggaran-tahunan.controller.js';
import { AnggaranTahunanService } from './anggaran-tahunan.service.js';

@Module({
  controllers: [AnggaranTahunanController],
  providers: [AnggaranTahunanService],
  exports: [AnggaranTahunanService],
})
export class AnggaranTahunanModule {}
