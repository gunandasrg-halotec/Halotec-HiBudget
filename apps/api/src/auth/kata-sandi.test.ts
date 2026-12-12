/** Uji penyandian kata sandi Argon2id (SRS-S01). */
import { describe, expect, it } from 'vitest';
import { PANJANG_KATA_SANDI_MINIMUM, cocokkanKataSandi, sandikanKataSandi } from './kata-sandi.js';

const SANDI = 'KataSandiUjiCoba2026';

describe('sandikanKataSandi', () => {
  it('menghasilkan hash Argon2id dengan parameter SRS-S01', async () => {
    const hash = await sandikanKataSandi(SANDI);
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).toContain('m=65536');
    expect(hash).toContain('t=3');
    expect(hash).toContain('p=4');
  });

  it('tidak pernah memuat kata sandinya', async () => {
    const hash = await sandikanKataSandi(SANDI);
    expect(hash).not.toContain(SANDI);
  });

  it('menghasilkan hash berbeda untuk kata sandi sama (garam acak)', async () => {
    const [a, b] = await Promise.all([sandikanKataSandi(SANDI), sandikanKataSandi(SANDI)]);
    expect(a).not.toBe(b);
  });

  it('menolak kata sandi lebih pendek dari 12 karakter', async () => {
    await expect(sandikanKataSandi('pendek123')).rejects.toThrow(
      new RegExp(`${PANJANG_KATA_SANDI_MINIMUM}`),
    );
  });
});

describe('cocokkanKataSandi', () => {
  it('cocok untuk kata sandi benar', async () => {
    const hash = await sandikanKataSandi(SANDI);
    expect(await cocokkanKataSandi(hash, SANDI)).toBe(true);
  });

  it('tidak cocok untuk kata sandi salah', async () => {
    const hash = await sandikanKataSandi(SANDI);
    expect(await cocokkanKataSandi(hash, `${SANDI}x`)).toBe(false);
  });

  it('tidak cocok dan tidak melempar untuk hash rusak', async () => {
    expect(await cocokkanKataSandi('bukan-hash', SANDI)).toBe(false);
  });
});
