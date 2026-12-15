import { Module } from '@nestjs/common';
import { AkunController } from './akun.controller.js';
import { AkunService } from './akun.service.js';
import { AkunTeranggarkan } from './akun-teranggarkan.js';
import { ImporCoaService } from './impor-coa.service.js';

@Module({
  controllers: [AkunController],
  providers: [AkunService, AkunTeranggarkan, ImporCoaService],
  exports: [AkunService, AkunTeranggarkan],
})
export class AkunModule {}
