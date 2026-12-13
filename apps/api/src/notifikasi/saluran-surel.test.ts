import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import type { Transporter } from 'nodemailer';
import { SaluranLog } from './saluran.js';
import { bacaPengaturanSmtp, pilihSaluran, SaluranSurel } from './saluran-surel.js';

const dari = (env: Record<string, string>) => (k: string) => env[k];

describe('bacaPengaturanSmtp', () => {
  it('null bila SMTP_HOST kosong', () => {
    expect(bacaPengaturanSmtp(dari({}))).toBeNull();
    expect(bacaPengaturanSmtp(dari({ SMTP_HOST: '  ' }))).toBeNull();
  });

  it('memakai port 587 tanpa TLS langsung secara bawaan', () => {
    expect(
      bacaPengaturanSmtp(dari({ SMTP_HOST: 'smtp.uji', SMTP_FROM: 'HiBudget <a@b>' })),
    ).toEqual({
      host: 'smtp.uji',
      port: 587,
      secure: false,
      user: undefined,
      pass: undefined,
      from: 'HiBudget <a@b>',
    });
  });

  it('port 465 memakai TLS langsung dan membawa autentikasi', () => {
    const p = bacaPengaturanSmtp(
      dari({
        SMTP_HOST: 'smtp.uji',
        SMTP_PORT: '465',
        SMTP_USER: 'u',
        SMTP_PASS: 'p',
        SMTP_FROM: 'a@b',
      }),
    );
    expect(p).toMatchObject({ port: 465, secure: true, user: 'u', pass: 'p' });
  });

  it('menolak SMTP_FROM kosong dan port tidak sah', () => {
    expect(() => bacaPengaturanSmtp(dari({ SMTP_HOST: 'smtp.uji' }))).toThrow(/SMTP_FROM/);
    expect(() =>
      bacaPengaturanSmtp(dari({ SMTP_HOST: 'smtp.uji', SMTP_PORT: 'abc', SMTP_FROM: 'a@b' })),
    ).toThrow(/SMTP_PORT/);
  });
});

describe('pilihSaluran', () => {
  const config = (env: Record<string, string>) =>
    ({ get: (k: string) => env[k] }) as unknown as ConfigService;

  it('jatuh ke SaluranLog bila SMTP_HOST kosong', () => {
    expect(pilihSaluran(config({}))).toBeInstanceOf(SaluranLog);
  });

  it('memakai SaluranSurel bila SMTP_HOST diisi', () => {
    expect(pilihSaluran(config({ SMTP_HOST: 'smtp.uji', SMTP_FROM: 'a@b' }))).toBeInstanceOf(
      SaluranSurel,
    );
  });
});

describe('SaluranSurel', () => {
  it('mengirim surel teks lewat transpor dengan pengirim SMTP_FROM', async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    const saluran = new SaluranSurel(
      { host: 'h', port: 587, secure: false, from: 'HiBudget <a@b>' },
      { sendMail } as unknown as Transporter,
    );
    await saluran.kirim({ kepada: 'x@y', perihal: 'Perihal', isi: 'Isi' });
    expect(sendMail).toHaveBeenCalledWith({
      from: 'HiBudget <a@b>',
      to: 'x@y',
      subject: 'Perihal',
      text: 'Isi',
    });
  });
});
