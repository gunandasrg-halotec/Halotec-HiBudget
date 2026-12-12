import { Module } from '@nestjs/common';
import { PenggunaController } from './pengguna.controller.js';
import { PenggunaService } from './pengguna.service.js';
import { UndanganModule } from '../undangan/undangan.module.js';

@Module({
  imports: [UndanganModule],
  controllers: [PenggunaController],
  providers: [PenggunaService],
  exports: [PenggunaService],
})
export class PenggunaModule {}
