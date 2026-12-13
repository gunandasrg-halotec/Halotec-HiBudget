import { Module } from '@nestjs/common';
import { AvrModule } from '../avr/avr.module.js';
import { LaporanKasMingguanModule } from '../kas-mingguan.module.js';
import { LaporanModule } from '../laporan.module.js';
import { EksporLaporanController } from './ekspor.controller.js';

/** US-60 — ekspor laporan Anggaran vs Realisasi, Pendapatan, dan Kas Mingguan (API-31). */
@Module({
  imports: [LaporanModule, AvrModule, LaporanKasMingguanModule],
  controllers: [EksporLaporanController],
})
export class EksporLaporanModule {}
