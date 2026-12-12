import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PenyediaAkunLokal } from './penyedia-akun-lokal.js';
import { PENYEDIA_AUTH } from './penyedia-auth.js';
import { PenjagaSesi } from './penjaga-sesi.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const rahasia = config.get<string>('JWT_SECRET');
        if (!rahasia || rahasia.length < 32) {
          throw new Error(
            'JWT_SECRET wajib diisi dan minimal 32 karakter (SRS-O02). Lihat .env.example.',
          );
        }
        return { secret: rahasia };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PenyediaAkunLokal,
    { provide: PENYEDIA_AUTH, useExisting: PenyediaAkunLokal },
    // Seluruh titik akhir tertutup kecuali yang ditandai @Publik().
    { provide: APP_GUARD, useClass: PenjagaSesi },
  ],
  exports: [AuthService],
})
export class AuthModule {}
