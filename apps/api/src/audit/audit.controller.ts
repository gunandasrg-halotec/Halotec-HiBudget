/**
 * Titik akhir log audit (US-12, API-36, FR-45).
 *
 * Hanya membaca: log audit tidak punya titik akhir tulis, ubah, maupun hapus.
 * Penulisannya selalu menyertai tindakan yang dicatatnya, dalam transaksi yang
 * sama (SRS-A05), dan basis data menolak `UPDATE`/`DELETE` (SRS-D05).
 */
import { Controller, Get, Query } from '@nestjs/common';
import { AuditService, type HalamanLog } from './audit.service.js';
import { DtoSaringanAudit } from './dto.js';
import { Butuh } from '../akses/dekorator.js';

@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Matriks hak akses SRS §6.2: "Melihat log audit" — GAF Manajer dan Admin. */
  @Butuh('lihat_log_audit')
  @Get()
  cari(@Query() saringan: DtoSaringanAudit): Promise<HalamanLog> {
    return this.audit.cari(saringan);
  }
}
