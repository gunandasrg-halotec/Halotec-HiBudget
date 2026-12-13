/**
 * `GET /approvals/:jenis/:id/history` — riwayat persetujuan dokumen (US-34, FR-26, FR-45,
 * ENT-23, ENT-24). Belum bernomor di SRS.
 *
 * Riwayat milik dokumen, sehingga terbuka bagi siapa pun yang boleh melihat anggaran
 * (`lihat_anggaran`). Hanya membaca: riwayat tidak dapat diubah (FR-26).
 */
import { BadRequestException, Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import type { EntriRiwayatPersetujuan, JenisDokumenPersetujuan } from '@hibudget/shared';
import { Butuh } from '../akses/dekorator.js';
import { galat } from '../galat.js';
import { RiwayatPersetujuanService } from './riwayat-persetujuan.service.js';

const JENIS: readonly JenisDokumenPersetujuan[] = ['annual', 'monthly_cash'];

@Controller('approvals')
export class RiwayatPersetujuanController {
  constructor(private readonly riwayat: RiwayatPersetujuanService) {}

  @Get(':jenis/:id/history')
  @Butuh('lihat_anggaran')
  ambil(
    @Param('jenis') jenis: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EntriRiwayatPersetujuan[]> {
    if (!JENIS.includes(jenis as JenisDokumenPersetujuan)) {
      throw new BadRequestException(
        galat('ERR-04', 'Jenis dokumen harus annual atau monthly_cash.'),
      );
    }
    return this.riwayat.riwayat(jenis as JenisDokumenPersetujuan, id);
  }
}
