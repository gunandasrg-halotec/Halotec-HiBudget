import { Module } from '@nestjs/common';
import { ProyekController } from './proyek.controller.js';
import { ProyekService } from './proyek.service.js';
import { KategoriProyekService } from './kategori-proyek.service.js';

@Module({
  controllers: [ProyekController],
  providers: [ProyekService, KategoriProyekService],
  exports: [ProyekService],
})
export class ProyekModule {}
