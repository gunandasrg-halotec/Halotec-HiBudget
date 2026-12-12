/** DTO tahun anggaran (US-13, API-05, ENT-04). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { TAHUN_MAKSIMUM, TAHUN_MINIMUM } from '@hibudget/shared';

/** Nilai uang dikirim sebagai string desimal (SRS §7), paling banyak dua angka di belakang koma. */
export const skemaUang = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^-?\d{1,16}(\.\d{1,2})?$/.test(v), 'Nilai uang tidak sah.');

export const skemaBuatTahun = z.object({
  year: z.coerce
    .number()
    .int('Tahun harus bilangan bulat.')
    .min(TAHUN_MINIMUM, `Tahun paling awal ${TAHUN_MINIMUM}.`)
    .max(TAHUN_MAKSIMUM, `Tahun paling akhir ${TAHUN_MAKSIMUM}.`),
  openingCash: skemaUang.optional(),
});
export class DtoBuatTahun extends createZodDto(skemaBuatTahun) {}

export const skemaUbahTahun = z.object({ openingCash: skemaUang });
export class DtoUbahTahun extends createZodDto(skemaUbahTahun) {}
