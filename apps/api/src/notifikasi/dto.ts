/** DTO lonceng notifikasi (US-62, API-37). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Lonceng hanya menampilkan butir terbaru; yang lebih lama tetap tersimpan. */
export const BUTIR_LONCENG_BAWAAN = 50;
export const BUTIR_LONCENG_MAKSIMUM = 100;

export const skemaDaftarLonceng = z.object({
  limit: z.coerce.number().int().min(1).max(BUTIR_LONCENG_MAKSIMUM).default(BUTIR_LONCENG_BAWAAN),
});

export class DtoDaftarLonceng extends createZodDto(skemaDaftarLonceng) {}
