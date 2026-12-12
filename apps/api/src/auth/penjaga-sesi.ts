/**
 * Penjaga sesi: menolak permintaan tanpa cookie akses yang sah (ERR-01).
 * Dipasang menyeluruh; titik akhir publik ditandai `@Publik()`.
 */
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { FastifyRequest } from 'fastify';
// Impor efek samping: menambahkan `cookies` pada FastifyRequest.
import '@fastify/cookie';
import { KUNCI_PUBLIK } from './publik.decorator.js';
import { KUKI_AKSES } from './kuki.js';
import type { MuatanAkses } from './auth.service.js';
import { galat } from '../galat.js';

export interface PermintaanBersesi extends FastifyRequest {
  pengguna?: MuatanAkses;
}

@Injectable()
export class PenjagaSesi implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(konteks: ExecutionContext): Promise<boolean> {
    const publik = this.reflector.getAllAndOverride<boolean>(KUNCI_PUBLIK, [
      konteks.getHandler(),
      konteks.getClass(),
    ]);
    if (publik) return true;

    const permintaan = konteks.switchToHttp().getRequest<PermintaanBersesi>();
    const token = permintaan.cookies?.[KUKI_AKSES];

    if (!token) {
      throw new UnauthorizedException(galat('ERR-01', 'Belum masuk.'));
    }

    try {
      permintaan.pengguna = await this.jwt.verifyAsync<MuatanAkses>(token);
    } catch {
      throw new UnauthorizedException(galat('ERR-01', 'Sesi berakhir. Silakan masuk kembali.'));
    }

    return true;
  }
}
