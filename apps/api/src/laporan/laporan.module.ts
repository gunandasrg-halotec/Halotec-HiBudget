import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { DataLaporanService } from './data-laporan.service.js';
import { PendapatanController } from './pendapatan/pendapatan.controller.js';
import { PendapatanService } from './pendapatan/pendapatan.service.js';

/** Fondasi Dasbor dan laporan (EP-09). Modul tiap layar mengimpor modul ini. */
@Module({
  imports: [AnggaranTahunanModule],
  controllers: [PendapatanController],
  providers: [DataLaporanService, PendapatanService],
  exports: [DataLaporanService, PendapatanService],
})
export class LaporanModule {}
