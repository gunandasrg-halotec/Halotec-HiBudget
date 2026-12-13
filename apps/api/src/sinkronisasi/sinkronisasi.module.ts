import { Module } from '@nestjs/common';
import { SinkronisasiController } from './sinkronisasi.controller.js';
import { SinkronisasiService } from './sinkronisasi.service.js';
import { PenjadwalSinkron } from './penjadwal.js';

/** Sinkronisasi Jurnal: pekerjaan pg-boss, sync_run, API-32/API-33 (US-48). */
@Module({
  controllers: [SinkronisasiController],
  providers: [SinkronisasiService, PenjadwalSinkron],
  exports: [SinkronisasiService],
})
export class SinkronisasiModule {}
