import { Injectable } from '@nestjs/common';

export interface StatusKesehatan {
  /** `ok` selama API menjawab. */
  status: 'ok';
  /** Nama layanan, memudahkan pembacaan log dan pemeriksaan wadah. */
  layanan: 'hibudget-api';
  versi: string;
  /** Cap waktu UTC (SRS-O05). */
  waktu: string;
}

@Injectable()
export class KesehatanService {
  periksa(): StatusKesehatan {
    return {
      status: 'ok',
      layanan: 'hibudget-api',
      versi: process.env.npm_package_version ?? '0.1.0',
      waktu: new Date().toISOString(),
    };
  }
}
