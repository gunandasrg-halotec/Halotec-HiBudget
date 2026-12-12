import { Controller, Get } from '@nestjs/common';
import { KesehatanService, StatusKesehatan } from './kesehatan.service.js';
import { Publik } from '../auth/publik.decorator.js';

/**
 * Titik akhir pemeriksaan kesehatan. Dipakai oleh Docker Compose, CI, dan web
 * untuk memastikan API hidup beserta keadaan sambungan basis datanya.
 */
@Controller('health')
export class KesehatanController {
  constructor(private readonly kesehatan: KesehatanService) {}

  // Dipanggil sebelum ada sesi, mis. oleh Docker dan CI.
  @Publik()
  @Get()
  periksa(): Promise<StatusKesehatan> {
    return this.kesehatan.periksa();
  }
}
