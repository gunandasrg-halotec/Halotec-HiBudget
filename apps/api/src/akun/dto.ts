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
