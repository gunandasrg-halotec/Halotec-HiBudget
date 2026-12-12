import { Controller, Get } from '@nestjs/common';
import { KesehatanService, StatusKesehatan } from './kesehatan.service.js';

/**
 * Titik akhir pemeriksaan kesehatan. Dipakai oleh Docker Compose, CI, dan web
 * untuk memastikan API hidup. Belum memeriksa basis data (menyusul di US-02).
 */
@Controller('health')
export class KesehatanController {
  constructor(private readonly kesehatan: KesehatanService) {}

  @Get()
  periksa(): StatusKesehatan {
    return this.kesehatan.periksa();
  }
}
