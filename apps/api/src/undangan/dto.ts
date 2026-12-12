/** DTO undangan dan aktivasi (US-07). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { PANJANG_KATA_SANDI_MINIMUM } from '../auth/kata-sandi.js';

export const skemaAktivasi = z.object({
  token: z.string().trim().min(32, 'Tautan tidak berlaku.'),
  kataSandi: z
    .string()
    .min(PANJANG_KATA_SANDI_MINIMUM, `Kata sandi minimal ${PANJANG_KATA_SANDI_MINIMUM} karakter.`),
});

export class DtoAktivasi extends createZodDto(skemaAktivasi) {}

/** US-08 — permintaan tautan setel ulang dari layar masuk. */
export const skemaLupa = z.object({
  email: z.string().trim().toLowerCase().email('Surel tidak sah.'),
});

export class DtoLupa extends createZodDto(skemaLupa) {}
