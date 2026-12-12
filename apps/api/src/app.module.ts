import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { KesehatanModule } from './kesehatan/kesehatan.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    KesehatanModule,
  ],
})
export class AppModule {}
