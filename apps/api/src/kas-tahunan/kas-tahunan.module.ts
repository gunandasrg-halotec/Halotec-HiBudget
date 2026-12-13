import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { KasTahunanController } from './kas-tahunan.controller.js';
import { KasTahunanService } from './kas-tahunan.service.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [KasTahunanController],
  providers: [KasTahunanService],
  exports: [KasTahunanService],
})
export class KasTahunanModule {}
