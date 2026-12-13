import { Module } from '@nestjs/common';
import { KotakPersetujuanController } from './kotak-persetujuan.controller.js';
import { KotakPersetujuanService } from './kotak-persetujuan.service.js';

/** Kotak Persetujuan (US-33): daftar dokumen lintas jenis yang menunggu keputusan. */
@Module({
  controllers: [KotakPersetujuanController],
  providers: [KotakPersetujuanService],
})
export class PersetujuanModule {}
