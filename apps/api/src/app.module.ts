import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { KesehatanModule } from './kesehatan/kesehatan.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    KesehatanModule,
  ],
})
export class AppModule {}
