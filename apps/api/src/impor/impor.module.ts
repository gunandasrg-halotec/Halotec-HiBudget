import { Module } from '@nestjs/common';
import { SinkronisasiModule } from '../sinkronisasi/sinkronisasi.module.js';
import { ImporController } from './impor.controller.js';
import { ImporService } from './impor.service.js';

/** Impor CSV buku besar sebagai jalur cadangan (US-64…US-66, FR-36a). */
@Module({
  imports: [SinkronisasiModule],
  controllers: [ImporController],
  providers: [ImporService],
  exports: [ImporService],
})
export class ImporModule {}
