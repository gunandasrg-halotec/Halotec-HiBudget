import { SetMetadata } from '@nestjs/common';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { MuatanAkses } from './auth.service.js';
import type { PermintaanBersesi } from './penjaga-sesi.js';

export const KUNCI_PUBLIK = 'hibudget:publik';

/** Menandai titik akhir yang dapat diakses tanpa sesi (mis. masuk). */
export const Publik = () => SetMetadata(KUNCI_PUBLIK, true);

/** Mengambil profil pengguna dari permintaan yang sudah lolos penjaga sesi. */
export const PenggunaSaatIni = createParamDecorator(
  (_data: unknown, konteks: ExecutionContext): MuatanAkses | undefined => {
    const permintaan = konteks.switchToHttp().getRequest<PermintaanBersesi>();
    return permintaan.pengguna;
  },
);
