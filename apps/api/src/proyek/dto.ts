/** DTO master proyek (US-15, API-07, FR-03, FR-04). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { TAHUN_MAKSIMUM, TAHUN_MINIMUM, skemaKategoriPendapatan } from '@hibudget/shared';
import { skemaUang } from '../tahun-anggaran/dto.js';

const skemaTahun = z.coerce.number().int().min(TAHUN_MINIMUM).max(TAHUN_MAKSIMUM);
const skemaProdukJurnal = z
  .string()
  .trim()
  .max(200)
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

const skemaBulanNilai = z
  .array(skemaUang.refine((v) => !v.startsWith('-'), 'Nilai proyek tidak boleh negatif.'))
  .length(12, 'Isi dua belas nilai bulan (Januari–Desember).');

/** US-92 / API-48 — HPP proyek: baris akun HPP × dua belas bulan (akun yang sama dijumlahkan). */
export const skemaBarisHpp = z.object({
  accountId: z.string().uuid('Akun HPP wajib dipilih.'),
  bulan: skemaBulanNilai,
});
export const skemaDaftarHpp = z.array(skemaBarisHpp).max(60);

export const skemaSaringanProyek = z.object({ year: skemaTahun.optional() });
export class DtoSaringanProyek extends createZodDto(skemaSaringanProyek) {}

export const skemaTambahProyek = z.object({
  year: skemaTahun,
  name: z.string().trim().min(2, 'Nama proyek wajib diisi.').max(200),
  category: skemaKategoriPendapatan,
  revenueAccountId: z.string().uuid('Akun penjualan wajib dipilih.'),
  jurnalProductName: skemaProdukJurnal,
  /** US-89 — nilai proyek per bulan (opsional); kosong = proyek bernilai 0. */
  bulan: skemaBulanNilai.optional(),
  /** US-93 — HPP proyek awal (opsional). */
  hpp: skemaDaftarHpp.optional(),
});
export class DtoTambahProyek extends createZodDto(skemaTambahProyek) {}

export const skemaUbahProyek = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    revenueAccountId: z.string().uuid().optional(),
    jurnalProductName: skemaProdukJurnal,
  })
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada yang diubah.');
export class DtoUbahProyek extends createZodDto(skemaUbahProyek) {}

export const skemaUbahKategori = z.object({ year: skemaTahun, category: skemaKategoriPendapatan });
export class DtoUbahKategori extends createZodDto(skemaUbahKategori) {}

export const skemaNilaiProyek = z.object({
  year: skemaTahun,
  bulan: skemaBulanNilai,
});
export class DtoNilaiProyek extends createZodDto(skemaNilaiProyek) {}

export const skemaHppProyek = z.object({ year: skemaTahun, baris: skemaDaftarHpp });
export class DtoHppProyek extends createZodDto(skemaHppProyek) {}
