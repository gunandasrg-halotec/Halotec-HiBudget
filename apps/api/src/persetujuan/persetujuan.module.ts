import { Module } from '@nestjs/common';
import { KotakPersetujuanController } from './kotak-persetujuan.controller.js';
import { KotakPersetujuanService } from './kotak-persetujuan.service.js';
import { RiwayatPersetujuanController } from './riwayat-persetujuan.controller.js';
import { RiwayatPersetujuanService } from './riwayat-persetujuan.service.js';

/**
 * Kotak Persetujuan (US-33): daftar dokumen lintas jenis yang menunggu keputusan; riwayat
 * persetujuan per dokumen (US-34, FR-26).
 */
@Module({
  controllers: [KotakPersetujuanController, RiwayatPersetujuanController],
  providers: [KotakPersetujuanService, RiwayatPersetujuanService],
})
export class PersetujuanModule {}
