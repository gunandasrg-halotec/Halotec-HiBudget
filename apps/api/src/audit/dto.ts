/** DTO pembacaan log audit (US-12, API-36). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Batas baris per halaman; log audit tumbuh terus, jadi selalu dipenggal. */
export const BARIS_PER_HALAMAN = 50;
export const BARIS_MAKSIMUM = 200;

const tanggal = z
  .string()
  .trim()
  .refine((nilai) => !Number.isNaN(Date.parse(nilai)), 'Tanggal tidak sah.')
  .transform((nilai) => new Date(nilai));

export const skemaSaringanAudit = z.object({
  /** Entitas yang disentuh, mis. `user`. */
  entity: z.string().trim().min(1).max(64).optional(),
  /** Dibatasi pada satu baris entitas tertentu. */
  entityId: z.string().trim().min(1).max(64).optional(),
  from: tanggal.optional(),
  to: tanggal.optional(),
  limit: z.coerce.number().int().min(1).max(BARIS_MAKSIMUM).default(BARIS_PER_HALAMAN),
  /** Pengenal baris terakhir halaman sebelumnya. */
  cursor: z.string().uuid().optional(),
});

export class DtoSaringanAudit extends createZodDto(skemaSaringanAudit) {}
