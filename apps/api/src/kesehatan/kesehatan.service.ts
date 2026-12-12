import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface StatusKesehatan {
  /** `ok` selama API menjawab. */
  status: 'ok';
  /** Nama layanan, memudahkan pembacaan log dan pemeriksaan wadah. */
  layanan: 'hibudget-api';
  versi: string;
  /** Keadaan sambungan ke PostgreSQL. API tetap menyala meski basis data belum siap. */
  basisData: 'ok' | 'tidak tersedia';
  /** Cap waktu UTC (SRS-O05). */
  waktu: string;
}

@Injectable()
export class KesehatanService {
  constructor(private readonly prisma: PrismaService) {}

  async periksa(): Promise<StatusKesehatan> {
    const basisDataSiap = await this.prisma.periksaSambungan();

    return {
      status: 'ok',
      layanan: 'hibudget-api',
      versi: process.env.npm_package_version ?? '0.1.0',
      basisData: basisDataSiap ? 'ok' : 'tidak tersedia',
      waktu: new Date().toISOString(),
    };
  }
}
