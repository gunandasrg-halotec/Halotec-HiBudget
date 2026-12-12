import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { KesehatanModule } from './kesehatan/kesehatan.module.js';
import { NotifikasiModule } from './notifikasi/notifikasi.module.js';
import { PenggunaModule } from './pengguna/pengguna.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UndanganModule } from './undangan/undangan.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    AuditModule,
    AuthModule,
    NotifikasiModule,
    UndanganModule,
    PenggunaModule,
    KesehatanModule,
  ],
})
export class AppModule {}
