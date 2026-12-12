/**
 * Aturan murni untuk administrasi pengguna (US-09) — tanpa basis data, agar dapat
 * diuji satuan dan dipakai bersama oleh layanan dan uji.
 */
import { KODE_PERAN, type KodePeran } from '@hibudget/shared';
import type { StatusPengguna } from '@prisma/client';

export interface PemegangPeran {
  peran: KodePeran[];
  status: StatusPengguna;
}

/**
 * Peran yang tidak dipegang satu pun pengguna **aktif** (FR-44b).
 *
 * Pengguna berstatus `menunggu_aktivasi` belum dihitung: ia belum dapat masuk,
 * jadi perannya belum benar-benar terisi. Urutannya mengikuti `KODE_PERAN`.
 */
export function peranTanpaPenggunaAktif(daftar: readonly PemegangPeran[]): KodePeran[] {
  const dipegang = new Set(daftar.filter((p) => p.status === 'aktif').flatMap((p) => p.peran));
  return KODE_PERAN.filter((kode) => !dipegang.has(kode));
}

/** Dua himpunan kode sama isinya, tanpa memperhatikan urutan. */
export function samaPersis(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const kiri = [...a].sort();
  const kanan = [...b].sort();
  return kiri.every((nilai, i) => nilai === kanan[i]);
}

/**
 * Admin tidak boleh mencabut kewenangannya sendiri mengelola pengguna: bila itu
 * terjadi, tidak ada jalan kembali lewat layar mana pun (keputusan US-09).
 */
export function menguncidiriSendiri(
  idSasaran: string,
  idAktor: string,
  peranBaru: readonly KodePeran[],
): boolean {
  if (idSasaran !== idAktor) return false;
  return !peranBaru.some((p) => p === 'admin' || p === 'dir');
}
