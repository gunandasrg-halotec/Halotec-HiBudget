import { Module } from '@nestjs/common';
import { KesehatanController } from './kesehatan.controller.js';
import { KesehatanService } from './kesehatan.service.js';

@Module({
  controllers: [KesehatanController],
  providers: [KesehatanService],
  exports: [KesehatanService],
})
export class KesehatanModule {}
