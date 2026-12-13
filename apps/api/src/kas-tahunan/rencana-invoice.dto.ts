/** DTO rencana invoice tahun berjalan (US-37, API-20, ENT-19). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { skemaKategoriPendapatan } from '@hibudget/shared';
import { skemaUang } from '../tahun-anggaran/dto.js';

export const skemaTambahRencanaInvoice = z.object({
  category: skemaKategoriPendapatan,
  number: z
    .string()
    .trim()
    .min(1, 'Nomor invoice wajib diisi.')
    .max(100, 'Nomor invoice paling panjang 100 karakter.'),
  issueMonth: z.coerce.number().int().min(1).max(12),
  amount: skemaUang.refine(
    (v) => !v.startsWith('-') && Number(v) > 0,
    'Nilai invoice harus lebih dari nol.',
  ),
  projectYearId: z.string().uuid().nullish(),
});
export class DtoTambahRencanaInvoice extends createZodDto(skemaTambahRencanaInvoice) {}
