/**
 * DTO administrasi pengguna (US-09, API-04, FR-44b).
 *
 * Tidak ada bidang kata sandi di mana pun: kata sandi hanya ditetapkan pemiliknya
 * sendiri lewat tautan undangan (FR-44d, K-37).
 */
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { skemaKodeCakupan, skemaKodePeran } from '@hibudget/shared';

/** Minimal satu peran; tanpa peran, pengguna tidak dapat melihat satu menu pun. */
const skemaPeran = z
  .array(skemaKodePeran)
  .min(1, 'Pilih sekurang-kurangnya satu peran.')
  .transform((daftar) => [...new Set(daftar)]);

export const skemaTambahPengguna = z.object({
  nama: z.string().trim().min(2, 'Nama lengkap wajib diisi.').max(120),
  email: z.string().trim().toLowerCase().email('Surel tidak sah.'),
  peran: skemaPeran,
  cakupan: skemaKodeCakupan,
});

export class DtoTambahPengguna extends createZodDto(skemaTambahPengguna) {}

export const skemaUbahPeran = z.object({ peran: skemaPeran });

export class DtoUbahPeran extends createZodDto(skemaUbahPeran) {}

export const skemaUbahCakupan = z.object({ cakupan: skemaKodeCakupan });

export class DtoUbahCakupan extends createZodDto(skemaUbahCakupan) {}

/**
 * Hanya `aktif` dan `nonaktif` yang dapat ditetapkan Admin. `menunggu_aktivasi`
 * ditinggalkan sendiri oleh pengguna saat ia menetapkan kata sandinya (SRS-S09).
 */
export const skemaUbahStatus = z.object({
  status: z.enum(['aktif', 'nonaktif'], {
    errorMap: () => ({ message: 'Status hanya dapat diubah menjadi aktif atau nonaktif.' }),
  }),
});

export class DtoUbahStatus extends createZodDto(skemaUbahStatus) {}
