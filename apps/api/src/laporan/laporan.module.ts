import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { DataLaporanService } from './data-laporan.service.js';

/** Fondasi Dasbor dan laporan (EP-09). Modul tiap layar mengimpor modul ini. */
@Module({
  imports: [AnggaranTahunanModule],
  providers: [DataLaporanService],
  exports: [DataLaporanService],
})
export class LaporanModule {}
