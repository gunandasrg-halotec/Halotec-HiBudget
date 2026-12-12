/**
 * Penjaga peran sederhana (ERR-02). Super User selalu lolos (K-31, FR-44c).
 *
 * Penegakan peran × cakupan yang lengkap dibangun pada US-10; penjaga ini hanya
 * menutup titik akhir yang sudah ada sekarang agar tidak terbuka untuk semua peran.
 */
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SetMetadata } from '@nestjs/common';
import type { PermintaanBersesi } from './penjaga-sesi.js';
import { galat } from '../galat.js';

export const KUNCI_PERAN = 'hibudget:peran';

/** Membatasi titik akhir pada peran tertentu. */
export const Peran = (...peran: string[]) => SetMetadata(KUNCI_PERAN, peran);

@Injectable()
export class PenjagaPeran implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(konteks: ExecutionContext): boolean {
    const diizinkan = this.reflector.getAllAndOverride<string[] | undefined>(KUNCI_PERAN, [
      konteks.getHandler(),
      konteks.getClass(),
    ]);
    if (!diizinkan || diizinkan.length === 0) return true;

    const pengguna = konteks.switchToHttp().getRequest<PermintaanBersesi>().pengguna;
    if (!pengguna) throw new ForbiddenException(galat('ERR-02', 'Anda tidak berhak.'));
    if (pengguna.super) return true;
    if (pengguna.peran.some((p) => diizinkan.includes(p))) return true;

    throw new ForbiddenException(galat('ERR-02', 'Anda tidak berhak melakukan tindakan ini.'));
  }
}
