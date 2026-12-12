import { Module } from '@nestjs/common';
import { TahunAnggaranController } from './tahun-anggaran.controller.js';
import { TahunAnggaranService } from './tahun-anggaran.service.js';

@Module({
  controllers: [TahunAnggaranController],
  providers: [TahunAnggaranService],
})
export class TahunAnggaranModule {}
