import { Module } from '@nestjs/common';
import { AnggaranTahunanModule } from '../anggaran-tahunan/anggaran-tahunan.module.js';
import { LabaRugiController } from './laba-rugi.controller.js';
import { LabaRugiService } from './laba-rugi.service.js';

@Module({
  imports: [AnggaranTahunanModule],
  controllers: [LabaRugiController],
  providers: [LabaRugiService],
})
export class LabaRugiModule {}
