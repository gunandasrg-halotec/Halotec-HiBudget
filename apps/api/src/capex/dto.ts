/** DTO item aset CAPEX (US-17, API-08, FR-09). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { TAHUN_MAKSIMUM, TAHUN_MINIMUM, skemaKategoriAset } from '@hibudget/shared';
import { skemaUang } from '../tahun-anggaran/dto.js';

const skemaTahun = z.coerce.number().int().min(TAHUN_MINIMUM).max(TAHUN_MAKSIMUM);
const skemaNama = z.string().trim().min(2, 'Nama item aset wajib diisi.').max(200);

export const skemaSaringanCapex = z.object({ year: skemaTahun.optional() });
export class DtoSaringanCapex extends createZodDto(skemaSaringanCapex) {}

export const skemaTambahCapex = z.object({
  year: skemaTahun,
  name: skemaNama,
  category: skemaKategoriAset,
  /** Bulan perolehan 1–12. */
  month: z.coerce.number().int().min(1).max(12),
  amount: skemaUang.refine((v) => !v.startsWith('-'), 'Nilai perolehan tidak boleh negatif.'),
});
export class DtoTambahCapex extends createZodDto(skemaTambahCapex) {}

export const skemaUbahCapex = z
  .object({ name: skemaNama.optional(), category: skemaKategoriAset.optional() })
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada yang diubah.');
export class DtoUbahCapex extends createZodDto(skemaUbahCapex) {}

export const skemaHapusCapex = z.object({ year: skemaTahun });
export class DtoHapusCapex extends createZodDto(skemaHapusCapex) {}

export const skemaUbahNilaiCapex = z.object({
  perubahan: z
    .array(
      z.object({
        capexItemId: z.string().uuid(),
        month: z.coerce.number().int().min(1).max(12),
        amount: skemaUang.refine((v) => !v.startsWith('-'), 'Nilai CAPEX tidak boleh negatif.'),
      }),
    )
    .min(1, 'Tidak ada nilai yang diubah.')
    .max(600),
});
export class DtoUbahNilaiCapex extends createZodDto(skemaUbahNilaiCapex) {}
