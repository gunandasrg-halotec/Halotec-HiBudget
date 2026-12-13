/** DTO transisi anggaran kas (API-25, FR-26, BR-07). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Penolakan wajib beralasan (FR-26, BR-07). */
export const skemaTolakKas = z.object({
  alasan: z
    .string({ required_error: 'Alasan penolakan wajib diisi.' })
    .trim()
    .min(1, 'Alasan penolakan wajib diisi.')
    .max(2000, 'Alasan penolakan paling banyak 2000 karakter.'),
});
export class DtoTolakKas extends createZodDto(skemaTolakKas) {}

/** FR-23c — penutupan anggaran kas memakai catatan opsional yang sama dengan anggaran tahunan. */
export { DtoTutup as DtoTutupKas } from '../anggaran-tahunan/dto.js';
