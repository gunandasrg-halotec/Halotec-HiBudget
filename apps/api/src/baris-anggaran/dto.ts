/** DTO baris anggaran tahunan (US-20, API-12, API-13, API-14). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { skemaBagianAkun, skemaKategoriPendapatan } from '@hibudget/shared';
import { skemaUang } from '../tahun-anggaran/dto.js';

export const skemaSaringanBaris = z.object({ tab: skemaBagianAkun });
export class DtoSaringanBaris extends createZodDto(skemaSaringanBaris) {}

export const skemaUbahBaris = z.object({
  perubahan: z
    .array(
      z.object({
        accountId: z.string().uuid(),
        category: skemaKategoriPendapatan.nullable().optional(),
        month: z.coerce.number().int().min(1).max(12),
        amount: skemaUang,
      }),
    )
    .min(1, 'Tidak ada nilai yang diubah.')
    .max(600),
});
export class DtoUbahBaris extends createZodDto(skemaUbahBaris) {}

export const skemaTambahAkun = z.object({ accountId: z.string().uuid() });
export class DtoTambahAkun extends createZodDto(skemaTambahAkun) {}

/** API-16 — salin dari anggaran atau realisasi tahun lalu (US-25, FR-12). */
export const skemaSalin = z.object({
  sumber: z.enum(['anggaran', 'realisasi']),
  timpa: z.literal(true, {
    errorMap: () => ({ message: 'Konfirmasi penimpaan nilai wajib (timpa: true).' }),
  }),
});
export class DtoSalin extends createZodDto(skemaSalin) {}

/** US-67 — impor Excel anggaran tahunan: berkas `.xlsx` dikirim sebagai base64. */
export const skemaImporExcel = z.object({
  isi: z.string().min(1, 'Berkas kosong.'),
  terapkan: z.boolean().default(false),
});
export class DtoImporExcel extends createZodDto(skemaImporExcel) {}
