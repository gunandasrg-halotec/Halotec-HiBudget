/** DTO transisi anggaran kas (API-25, FR-26, BR-07). */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { skemaUang } from '../tahun-anggaran/dto.js';

/** Penolakan wajib beralasan (FR-26, BR-07). */
export const skemaTolakKas = z.object({
  alasan: z
    .string({ required_error: 'Alasan penolakan wajib diisi.' })
    .trim()
    .min(1, 'Alasan penolakan wajib diisi.')
    .max(2000, 'Alasan penolakan paling banyak 2000 karakter.'),
});
export class DtoTolakKas extends createZodDto(skemaTolakKas) {}

/** FR-23c — penutupan anggaran kas memakai catatan opsional yang sama dengan anggaran tahunan. */
export { DtoTutup as DtoTutupKas } from '../anggaran-tahunan/dto.js';

/** FR-23c, K-20 — buka kembali anggaran kas memakai alasan wajib yang sama dengan tahunan. */
export { DtoBukaKembali as DtoBukaKembaliKas } from '../anggaran-tahunan/dto.js';

const uangTakNegatif = skemaUang.refine((v) => !v.startsWith('-'), 'Nilai tidak boleh negatif.');

/** API-24 `PATCH /cash/:year/:month/lines` — mengisi nilai per minggu (FR-20, US-44). */
export const skemaUbahNilaiKas = z.object({
  perubahan: z
    .array(
      z.object({
        lineId: z.string().uuid('Pengenal baris tidak valid.'),
        week: z.number().int().min(1, 'Minggu 1–4.').max(4, 'Minggu 1–4.'),
        amount: uangTakNegatif,
      }),
    )
    .min(1, 'Minimal satu perubahan.')
    .max(200, 'Paling banyak 200 perubahan sekali kirim.'),
});
export class DtoUbahNilaiKas extends createZodDto(skemaUbahNilaiKas) {}

/** API-24 `POST /cash/:year/:month/lines` — baris manual (FR-19, FR-21, US-44). */
export const skemaTambahBarisKasBulanan = z.object({
  jenis: z.enum(['penerimaan', 'pengeluaran'], { required_error: 'Jenis baris wajib dipilih.' }),
  label: z
    .string({ required_error: 'Uraian wajib diisi.' })
    .trim()
    .min(1, 'Uraian wajib diisi.')
    .max(200, 'Uraian paling banyak 200 karakter.'),
  /** Keterangan dasar, mis. "Basis Sep", "Tetap", "Est." (FR-19). */
  keterangan: z.string().trim().max(200, 'Keterangan paling banyak 200 karakter.').optional(),
  minggu: z.array(uangTakNegatif).length(4, 'Isi empat nilai minggu.').optional(),
});
export class DtoTambahBarisKasBulanan extends createZodDto(skemaTambahBarisKasBulanan) {}
