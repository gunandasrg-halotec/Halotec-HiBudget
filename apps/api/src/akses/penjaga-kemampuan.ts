/**
 * Penjaga kemampuan (US-10, SRS §6.2, ERR-02) — pengganti penjaga peran sederhana US-07.
 *
 * Titik akhir menyebut kemampuan lewat `@Butuh(...)`; matriksnya ada di
 * `@hibudget/shared`. Super User melewati pemeriksaan ini kecuali pada tahap
 * persetujuan milik peran lain (SRS-S08, K-31).
 */
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { bolehKemampuan, type Kemampuan, type KodePeran } from '@hibudget/shared';
import type { PermintaanBersesi } from '../auth/penjaga-sesi.js';
import { KUNCI_KEMAMPUAN } from './dekorator.js';
import { galat } from '../galat.js';

@Injectable()
export class PenjagaKemampuan implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(konteks: ExecutionContext): boolean {
    const dibutuhkan = this.reflector.getAllAndOverride<Kemampuan[] | undefined>(KUNCI_KEMAMPUAN, [
      konteks.getHandler(),
      konteks.getClass(),
    ]);
    if (!dibutuhkan || dibutuhkan.length === 0) return true;

    const pengguna = konteks.switchToHttp().getRequest<PermintaanBersesi>().pengguna;
    if (!pengguna) throw new ForbiddenException(galat('ERR-02', 'Anda tidak berhak.'));

    const peran = pengguna.peran as KodePeran[];
    // Satu kemampuan saja sudah cukup; titik akhir yang menyebut beberapa kemampuan
    // berarti "salah satu dari ini".
    const boleh = dibutuhkan.some((k) => bolehKemampuan(peran, pengguna.super, k));
    if (boleh) return true;

    throw new ForbiddenException(galat('ERR-02', 'Anda tidak berhak melakukan tindakan ini.'));
  }
}
