/**
 * Penyuntingan setelah status Berlaku (US-27, K-24, BR-02).
 *
 * Dokumen `draf` dan `berlaku` dapat disunting; `diajukan` dan `ditutup` menolak (ERR-03, 409).
 * Setiap perubahan pada dokumen yang sudah berlaku ditandai pada ringkasan Log Audit agar
 * penyesuaian pasca-persetujuan mudah ditelusuri.
 */
import { ConflictException } from '@nestjs/common';
import { bolehSuntingPadaKeadaan } from '@hibudget/shared';
import { galat } from '../galat.js';

/** Akhiran ringkasan audit untuk perubahan pada dokumen berlaku; kosong untuk keadaan lain. */
export function tandaBerlaku(status: string): string {
  return status === 'berlaku' ? ' — penyesuaian setelah Berlaku (K-24)' : '';
}

/** Menolak penyuntingan dokumen yang sedang diajukan atau sudah ditutup (ERR-03). */
export function pastikanDapatDisunting(
  dok: { status: string; version: number },
  year: number,
): void {
  if (bolehSuntingPadaKeadaan(dok.status)) return;
  const keadaan = dok.status === 'ditutup' ? 'sudah ditutup' : 'sedang diajukan';
  throw new ConflictException(
    galat(
      'ERR-03',
      `Anggaran Tahunan ${year} versi ${dok.version} ${keadaan}; nilai tidak dapat disunting.`,
    ),
  );
}
