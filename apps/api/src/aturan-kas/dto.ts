/** DTO aturan waktu kas (US-18, API-09, API-10, FR-17a, FR-18). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  TAHUN_MAKSIMUM,
  TAHUN_MINIMUM,
  skemaKategoriPendapatan,
  skemaWaktuKas,
} from '@hibudget/shared';

const skemaAkun = z
  .array(z.string().uuid())
  .min(1, 'Pilih sekurang-kurangnya satu akun.')
  .transform((d) => [...new Set(d)]);

export const skemaTambahAturan = z.object({
  label: z.string().trim().min(2, 'Uraian aturan wajib diisi.').max(200),
  timing: skemaWaktuKas,
  accountIds: skemaAkun,
});
export class DtoTambahAturan extends createZodDto(skemaTambahAturan) {}

export const skemaUbahAturan = z
  .object({
    label: z.string().trim().min(2).max(200).optional(),
    timing: skemaWaktuKas.optional(),
    accountIds: skemaAkun.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada yang diubah.');
export class DtoUbahAturan extends createZodDto(skemaUbahAturan) {}

const skemaTahun = z.coerce.number().int().min(TAHUN_MINIMUM).max(TAHUN_MAKSIMUM);
export const skemaTahunQuery = z.object({ year: skemaTahun.optional() });
export class DtoTahunQuery extends createZodDto(skemaTahunQuery) {}

export const skemaUbahTagih = z.object({
  year: skemaTahun,
  category: skemaKategoriPendapatan,
  timing: skemaWaktuKas,
});
export class DtoUbahTagih extends createZodDto(skemaUbahTagih) {}
