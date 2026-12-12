/**
 * Cookie sesi (SRS-S02): `httpOnly`, `SameSite=Lax`, `Secure` di luar pengembangan.
 * Token tidak pernah dikirim ke JavaScript peramban.
 */
import type { FastifyReply } from 'fastify';
import { UMUR_AKSES_DETIK, UMUR_SEGAR_DETIK } from './auth.service.js';

export const KUKI_AKSES = 'hb_akses';
export const KUKI_SEGAR = 'hb_segar';

function aman(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function pasangKukiSesi(balas: FastifyReply, tokenAkses: string, tokenSegar: string): void {
  balas.setCookie(KUKI_AKSES, tokenAkses, {
    httpOnly: true,
    sameSite: 'lax',
    secure: aman(),
    path: '/',
    maxAge: UMUR_AKSES_DETIK,
  });

  balas.setCookie(KUKI_SEGAR, tokenSegar, {
    httpOnly: true,
    sameSite: 'lax',
    secure: aman(),
    // Hanya dikirim ke titik akhir yang memerlukannya.
    path: '/',
    maxAge: UMUR_SEGAR_DETIK,
  });
}

export function hapusKukiSesi(balas: FastifyReply): void {
  for (const nama of [KUKI_AKSES, KUKI_SEGAR]) {
    balas.clearCookie(nama, { path: '/' });
  }
}
