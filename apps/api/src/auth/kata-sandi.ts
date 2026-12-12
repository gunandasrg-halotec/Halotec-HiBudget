/**
 * Penyandian kata sandi — Argon2id dengan parameter SRS-S01: m=64MB, t=3, p=4.
 * Panjang minimum 12 karakter.
 */
import argon2, { type HashOptions } from 'argon2';

export const PANJANG_KATA_SANDI_MINIMUM = 12;

const PENGATURAN: HashOptions & { raw?: false } = {
  type: argon2.argon2id,
  memoryCost: 65_536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
};

export async function sandikanKataSandi(kataSandi: string): Promise<string> {
  if (kataSandi.length < PANJANG_KATA_SANDI_MINIMUM) {
    throw new Error(`Kata sandi minimal ${PANJANG_KATA_SANDI_MINIMUM} karakter (SRS-S01).`);
  }
  return argon2.hash(kataSandi, PENGATURAN);
}

export async function cocokkanKataSandi(hash: string, kataSandi: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, kataSandi);
  } catch {
    // Hash rusak atau bukan Argon2 — diperlakukan sebagai tidak cocok.
    return false;
  }
}
