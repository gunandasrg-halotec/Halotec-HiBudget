/** DTO transisi anggaran tahunan (API-17, US-29). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Panjang alasan penolakan paling banyak; cukup untuk beberapa paragraf. */
export const ALASAN_MAKSIMUM = 1000;

/** BR-07 — penolakan wajib disertai alasan. */
export const skemaTolak = z.object({
  alasan: z
    .string({ required_error: 'Alasan penolakan wajib diisi.' })
    .trim()
    .min(1, 'Alasan penolakan wajib diisi.')
    .max(ALASAN_MAKSIMUM, `Alasan penolakan paling banyak ${ALASAN_MAKSIMUM} karakter.`),
});
export class DtoTolak extends createZodDto(skemaTolak) {}
