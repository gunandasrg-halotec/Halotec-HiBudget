/** DTO autentikasi — validasi masukan memakai Zod lewat nestjs-zod (SRS §3). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { PANJANG_KATA_SANDI_MINIMUM } from './kata-sandi.js';

export const skemaMasuk = z.object({
  email: z.string().trim().toLowerCase().email('Surel tidak sah.'),
  kataSandi: z
    .string()
    .min(PANJANG_KATA_SANDI_MINIMUM, `Kata sandi minimal ${PANJANG_KATA_SANDI_MINIMUM} karakter.`),
});

export class DtoMasuk extends createZodDto(skemaMasuk) {}

export type Masuk = z.infer<typeof skemaMasuk>;
