/**
 * Saluran surel lewat SMTP (US-61, FR-28) — implementasi antarmuka `NotificationChannel`
 * (`SaluranNotifikasi`) yang sesungguhnya.
 *
 * Konfigurasi dibaca dari lingkungan (SRS-O02): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
 * `SMTP_PASS`, `SMTP_FROM`. Bila `SMTP_HOST` kosong, `pilihSaluran` memakai `SaluranLog`
 * sehingga pengembangan dan uji tetap berjalan tanpa server surel.
 */
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { SaluranLog, type PesanNotifikasi, type SaluranNotifikasi } from './saluran.js';

export interface PengaturanSmtp {
  host: string;
  port: number;
  /** TLS langsung (port 465). Port lain memakai STARTTLS bila server menawarkannya. */
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
}

/** Membaca pengaturan SMTP; `null` bila `SMTP_HOST` tidak diisi. */
export function bacaPengaturanSmtp(
  ambil: (kunci: string) => string | undefined,
): PengaturanSmtp | null {
  const host = ambil('SMTP_HOST')?.trim();
  if (!host) return null;

  const port = Number(ambil('SMTP_PORT') ?? 587);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error('SMTP_PORT harus bilangan bulat positif (SRS-O02). Lihat .env.example.');
  }
  const from = ambil('SMTP_FROM')?.trim();
  if (!from) {
    throw new Error('SMTP_FROM wajib diisi bila SMTP_HOST diisi (SRS-O02). Lihat .env.example.');
  }
  const user = ambil('SMTP_USER')?.trim() || undefined;
  const pass = ambil('SMTP_PASS') || undefined;
  return { host, port, secure: port === 465, user, pass, from };
}

export class SaluranSurel implements SaluranNotifikasi {
  readonly nama = 'surel';
  private readonly log = new Logger('SaluranSurel');
  private readonly transpor: Transporter;

  constructor(
    private readonly pengaturan: PengaturanSmtp,
    transpor?: Transporter,
  ) {
    this.transpor =
      transpor ??
      nodemailer.createTransport({
        host: pengaturan.host,
        port: pengaturan.port,
        secure: pengaturan.secure,
        ...(pengaturan.user ? { auth: { user: pengaturan.user, pass: pengaturan.pass } } : {}),
      });
  }

  async kirim(pesan: PesanNotifikasi): Promise<void> {
    await this.transpor.sendMail({
      from: this.pengaturan.from,
      to: pesan.kepada,
      subject: pesan.perihal,
      text: pesan.isi,
    });
    this.log.debug(`Surel terkirim ke ${pesan.kepada} — ${pesan.perihal}`);
  }
}

/** Fabrik penyedia `SALURAN_NOTIFIKASI`: SMTP bila dikonfigurasi, log bila tidak. */
export function pilihSaluran(config: ConfigService): SaluranNotifikasi {
  const pengaturan = bacaPengaturanSmtp((k) => config.get<string>(k));
  if (!pengaturan) {
    new Logger('Notifikasi').log('SMTP_HOST kosong — surel hanya dicatat ke log server.');
    return new SaluranLog();
  }
  return new SaluranSurel(pengaturan);
}
