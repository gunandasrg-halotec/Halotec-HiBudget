import { Module } from '@nestjs/common';
import { PengingatPersetujuanService } from './pengingat.service.js';
import { PenjadwalPengingat } from './penjadwal.js';

/** Pengingat dokumen menunggu > 2 hari kerja (US-63, FR-28). */
@Module({
  providers: [PengingatPersetujuanService, PenjadwalPengingat],
  exports: [PengingatPersetujuanService],
})
export class PengingatModule {}
