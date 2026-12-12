/**
 * Penjaga cakupan (ScopeGuard — US-10, SRS-S05, K-29, K-30, ERR-02).
 *
 * Cakupan melekat pada pengguna (`user.scope`), bukan pada perannya, dan dibandingkan
 * dengan lokasi akun (`account.location`). Pengguna bercakupan Kantor Medan atau Kantor
 * Jakarta hanya boleh menyentuh akun berlokasi sama; akun **bersama** hanya untuk
 * cakupan Semua unit.
 *
 * Penegakannya di sini, bukan dengan menyembunyikan kolom di layar (SRS-S05). Super User
 * melewati pemeriksaan ini karena cakupannya memang Semua unit (K-31).
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  NAMA_CAKUPAN,
  NAMA_LOKASI_AKUN,
  bolehSuntingAkun,
  type KodeCakupan,
  type KodeLokasiAkun,
} from '@hibudget/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PermintaanBersesi } from '../auth/penjaga-sesi.js';
import { KUNCI_CAKUPAN_AKUN, type SumberNilai } from './dekorator.js';
import { nilaiDariPermintaan } from './nilai-permintaan.js';
import { galat } from '../galat.js';

@Injectable()
export class PenjagaCakupan implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(konteks: ExecutionContext): Promise<boolean> {
    const sumber = this.reflector.getAllAndOverride<SumberNilai | undefined>(KUNCI_CAKUPAN_AKUN, [
      konteks.getHandler(),
      konteks.getClass(),
    ]);
    if (!sumber) return true;

    const permintaan = konteks.switchToHttp().getRequest<PermintaanBersesi>();
    const pengguna = permintaan.pengguna;
    if (!pengguna) throw new ForbiddenException(galat('ERR-02', 'Anda tidak berhak.'));

    const akunId = nilaiDariPermintaan(permintaan, sumber);
    if (!akunId) {
      throw new NotFoundException(galat('ERR-04', 'Akun yang dimaksud tidak disebutkan.'));
    }

    const akun = await this.prisma.akun.findUnique({
      where: { id: akunId },
      select: { code: true, name: true, location: true },
    });
    if (!akun) throw new NotFoundException(galat('ERR-04', 'Akun tidak ditemukan.'));

    const cakupan = pengguna.cakupan as KodeCakupan;
    const lokasi = akun.location as KodeLokasiAkun;
    if (bolehSuntingAkun(cakupan, lokasi)) return true;

    throw new ForbiddenException(
      galat(
        'ERR-02',
        `Akun ${akun.code} ${akun.name} berlokasi ${NAMA_LOKASI_AKUN[lokasi]}, ` +
          `di luar cakupan Anda (${NAMA_CAKUPAN[cakupan]}).`,
      ),
    );
  }
}
