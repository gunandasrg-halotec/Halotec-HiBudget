/**
 * Saluran notifikasi (antarmuka `NotificationChannel`, FR-28).
 *
 * Pengiriman surel sesungguhnya dibangun pada US-61. Sampai itu ada, implementasi
 * bawaan hanya mencatat isi pesan ke log server, sehingga tautan undangan dapat
 * dipakai saat pengembangan tanpa menambah ketergantungan pengirim surel.
 */
import { Injectable, Logger } from '@nestjs/common';

export interface PesanNotifikasi {
  kepada: string;
  perihal: string;
  isi: string;
}

export const SALURAN_NOTIFIKASI = Symbol('SALURAN_NOTIFIKASI');

export interface SaluranNotifikasi {
  readonly nama: string;
  kirim(pesan: PesanNotifikasi): Promise<void>;
}

@Injectable()
export class SaluranLog implements SaluranNotifikasi {
  readonly nama = 'log';
  private readonly log = new Logger('Notifikasi');

  async kirim(pesan: PesanNotifikasi): Promise<void> {
    this.log.log(`Kepada ${pesan.kepada} — ${pesan.perihal}\n${pesan.isi}`);
  }
}
