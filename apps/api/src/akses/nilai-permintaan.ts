/** Mengambil satu nilai dari permintaan menurut `SumberNilai` (US-10). */
import type { PermintaanBersesi } from '../auth/penjaga-sesi.js';
import type { SumberNilai } from './dekorator.js';

export function nilaiDariPermintaan(
  permintaan: PermintaanBersesi,
  sumber: SumberNilai,
): string | null {
  const wadah = (
    sumber.dari === 'param'
      ? permintaan.params
      : sumber.dari === 'query'
        ? permintaan.query
        : permintaan.body
  ) as Record<string, unknown> | undefined;

  const nilai = wadah?.[sumber.kunci];
  if (typeof nilai === 'string' && nilai.length > 0) return nilai;
  if (typeof nilai === 'number') return String(nilai);
  return null;
}
