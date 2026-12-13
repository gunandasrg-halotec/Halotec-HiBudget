/**
 * API-21 `POST /annual/:year/cash/pull-aging` — menarik piutang terbuka ke B1 (US-36) dan
 * hutang & kewajiban terbuka ke D1 (US-39) dalam satu transaksi (FR-35a).
 *
 * Bila salah satu potret belum ada, bagiannya `null` dan bagian lain tetap ditarik; galat 422
 * hanya bila keduanya tidak ada. Tiap bagian mencatat entri auditnya sendiri
 * (`kas_tahunan.piutang_ditarik`, `kas_tahunan.hutang_ditarik`).
 */
import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AnggaranTahunanService } from '../anggaran-tahunan/anggaran-tahunan.service.js';
import { galat } from '../galat.js';
import type { AktorKas } from './kas-tahunan.service.js';
import { PiutangKasService, type HasilTarikPiutang } from './piutang.js';
import { HutangKasService, type HasilTarikHutang } from './hutang.js';

export interface HasilTarikAging {
  /** `null` bila belum ada potret `ar_open` sebelum 1 Januari. */
  piutang: HasilTarikPiutang | null;
  /** `null` bila belum ada potret `ap_open` sebelum 1 Januari. */
  hutang: HasilTarikHutang | null;
}

@Injectable()
export class TarikAgingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly anggaran: AnggaranTahunanService,
    private readonly piutang: PiutangKasService,
    private readonly hutang: HutangKasService,
  ) {}

  async tarik(year: number, aktor: AktorKas): Promise<HasilTarikAging> {
    const { dok } = await this.anggaran.dokumen(year);
    return this.prisma.$transaction(async (trx) => {
      const piutang = await this.piutang.tarikPiutang(trx, dok, year, aktor);
      const hutang = await this.hutang.tarikHutang(trx, dok, year, aktor);
      if (!piutang && !hutang) {
        throw new UnprocessableEntityException(
          galat(
            'ERR-04',
            `Belum ada data piutang terbuka maupun hutang & kewajiban terbuka dari Jurnal per ` +
              `31 Des ${year - 1} atau sebelumnya. Sinkronkan atau impor laporan umur piutang, ` +
              'umur hutang, dan neraca terlebih dahulu.',
          ),
        );
      }
      return { piutang, hutang };
    });
  }
}
