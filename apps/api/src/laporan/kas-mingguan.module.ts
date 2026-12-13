import { Module } from '@nestjs/common';
import { AnggaranKasModule } from '../anggaran-kas/anggaran-kas.module.js';
import { LaporanKasMingguanController } from './kas-mingguan.controller.js';
import { LaporanKasMingguanService } from './kas-mingguan.service.js';

/** US-59 — Laporan Kas Mingguan (API-30). */
@Module({
  imports: [AnggaranKasModule],
  controllers: [LaporanKasMingguanController],
  providers: [LaporanKasMingguanService],
  exports: [LaporanKasMingguanService],
})
export class LaporanKasMingguanModule {}
