/** DTO anggaran kas tahunan (US-35, API-19, FR-14e, FR-14f). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { skemaUang } from '../tahun-anggaran/dto.js';

/** API-19 — jadwal per bulan baris B1, B2, B3, D1, D4. */
export const skemaUbahJadwalKas = z.object({
  perubahan: z
    .array(
      z.object({
        lineId: z.string().uuid(),
        month: z.coerce.number().int().min(1).max(12),
        amount: skemaUang.refine((v) => !v.startsWith('-'), 'Nilai jadwal tidak boleh negatif.'),
      }),
    )
    .min(1, 'Tidak ada nilai yang diubah.')
    .max(1200),
});
export class DtoUbahJadwalKas extends createZodDto(skemaUbahJadwalKas) {}
