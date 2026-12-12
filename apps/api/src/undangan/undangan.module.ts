import { Module } from '@nestjs/common';
import { UndanganController } from './undangan.controller.js';
import { UndanganService } from './undangan.service.js';

@Module({
  controllers: [UndanganController],
  providers: [UndanganService],
  exports: [UndanganService],
})
export class UndanganModule {}
