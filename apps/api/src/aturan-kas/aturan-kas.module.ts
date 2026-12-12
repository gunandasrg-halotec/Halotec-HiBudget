import { Module } from '@nestjs/common';
import { ProyekModule } from '../proyek/proyek.module.js';
import { AturanKasController } from './aturan-kas.controller.js';
import { AturanKasService } from './aturan-kas.service.js';

@Module({
  imports: [ProyekModule],
  controllers: [AturanKasController],
  providers: [AturanKasService],
})
export class AturanKasModule {}
