/** DTO transisi anggaran tahunan (API-17, US-29). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Panjang alasan penolakan paling banyak; cukup untuk beberapa paragraf. */
export const ALASAN_MAKSIMUM = 1000;

/** BR-07 — penolakan wajib disertai alasan. */
export const skemaTolak = z.object({
  alasan: z
    .string({ required_error: 'Alasan penolakan wajib diisi.' })
    .trim()
    .min(1, 'Alasan penolakan wajib diisi.')
    .max(ALASAN_MAKSIMUM, `Alasan penolakan paling banyak ${ALASAN_MAKSIMUM} karakter.`),
});
export class DtoTolak extends createZodDto(skemaTolak) {}

/**
 * US-85 — Target Penjualan: satu nilai Rupiah utuh per tahun (K-50), tanpa PPN (K-53); `null`
 * mengosongkan target.
 */
export const skemaTargetPenjualan = z.object({
  nilai: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine(
      (v) => /^\d{1,16}(\.\d{1,2})?$/.test(v),
      'Target Penjualan harus berupa Rupiah, tidak negatif.',
    )
    .nullable(),
});
export class DtoTargetPenjualan extends createZodDto(skemaTargetPenjualan) {}

/** Panjang catatan penutupan paling banyak (FR-23c). */
export const CATATAN_TUTUP_MAKSIMUM = 500;

/**
 * FR-23c — catatan penutupan bersifat opsional (mockup "Catatan penutupan (opsional)").
 * Isian kosong atau hanya spasi diperlakukan sebagai tanpa catatan. Dipakai bersama
 * penutupan anggaran kas (API-25).
 */
export const skemaTutup = z.object({
  catatan: z
    .string()
    .trim()
    .max(
      CATATAN_TUTUP_MAKSIMUM,
      `Catatan penutupan paling banyak ${CATATAN_TUTUP_MAKSIMUM} karakter.`,
    )
    .nullish()
    .transform((v) => (v ? v : null)),
});
export class DtoTutup extends createZodDto(skemaTutup) {}

/**
 * FR-14j, FR-23c, K-24 — membuka kembali dokumen yang ditutup wajib beralasan (mockup
 * "Alasan membuka kembali (wajib)"); alasan disimpan di ENT-14/ENT-20 `reopened_reason`.
 * Dipakai bersama pembukaan kembali anggaran kas (API-25).
 */
export const skemaBukaKembali = z.object({
  alasan: z
    .string({ required_error: 'Alasan membuka kembali wajib diisi.' })
    .trim()
    .min(1, 'Alasan membuka kembali wajib diisi.')
    .max(ALASAN_MAKSIMUM, `Alasan membuka kembali paling banyak ${ALASAN_MAKSIMUM} karakter.`),
});
export class DtoBukaKembali extends createZodDto(skemaBukaKembali) {}
