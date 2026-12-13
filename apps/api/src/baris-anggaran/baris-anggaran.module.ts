import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { BarisAnggaranController } from './baris-anggaran.controller.js';
import { BarisAnggaranService } from './baris-anggaran.service.js';
import { SalinAnggaranService } from './salin.service.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [BarisAnggaranController],
  providers: [BarisAnggaranService, SalinAnggaranService],
})
export class BarisAnggaranModule {}
