import { Controller, Get } from '@nestjs/common';
import { KesehatanService, StatusKesehatan } from './kesehatan.service.js';

/**
 * Titik akhir pemeriksaan kesehatan. Dipakai oleh Docker Compose, CI, dan web
 * untuk memastikan API hidup beserta keadaan sambungan basis datanya.
 */
@Controller('health')
export class KesehatanController {
  constructor(private readonly kesehatan: KesehatanService) {}

  @Get()
  periksa(): Promise<StatusKesehatan> {
    return this.kesehatan.periksa();
  }
}
