import { Module } from '@nestjs/common';
import { AnggaranTahunanController } from './anggaran-tahunan.controller.js';
import { AnggaranTahunanService } from './anggaran-tahunan.service.js';
import { TransisiTahunanService } from './transisi.service.js';

@Module({
  controllers: [AnggaranTahunanController],
  providers: [AnggaranTahunanService, TransisiTahunanService],
  exports: [AnggaranTahunanService],
})
export class AnggaranTahunanModule {}
