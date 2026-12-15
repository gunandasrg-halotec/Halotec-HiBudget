/** DTO daftar akun (US-14, API-06, FR-05a). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { skemaBagianAkun, skemaKodeLokasiAkun } from '@hibudget/shared';

export const skemaSaringanAkun = z.object({
  section: skemaBagianAkun.optional(),
  unbudgeted: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  q: z.string().trim().max(100).optional(),
});
export class DtoSaringanAkun extends createZodDto(skemaSaringanAkun) {}

export const skemaUbahLokasi = z.object({ location: skemaKodeLokasiAkun });
export class DtoUbahLokasi extends createZodDto(skemaUbahLokasi) {}

/** Impor COA: berkas `.xlsx` ekspor Daftar Akun Jurnal dikirim sebagai base64. */
export const skemaImporCoa = z.object({
  isi: z.string().min(1, 'Berkas kosong.'),
  terapkan: z.boolean().default(false),
});
export class DtoImporCoa extends createZodDto(skemaImporCoa) {}
