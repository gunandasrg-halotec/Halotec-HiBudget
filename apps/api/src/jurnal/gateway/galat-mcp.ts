// US-76 — galat khusus klien MCP Jurnal.
//
// `message` selalu bahasa pengguna tanpa nama variabel, URL, token, atau kode acuan (K-42):
// pesan inilah yang sampai ke layar lewat `StatusSinkron.pesanTakTersedia` dan `sync_run.error`.
// Rincian teknis untuk operator ada di `detail` dan hanya ditulis ke log server.
import { JurnalTidakTersedia } from './antarmuka.js';

export type SebabTakTersedia =
  'belum_dikonfigurasi' | 'token_salah' | 'tidak_terjangkau' | 'galat_sumber' | 'tool_dilarang';

export class JurnalMcpGalat extends JurnalTidakTersedia {
  constructor(
    readonly sebab: SebabTakTersedia,
    pesanPengguna: string,
    readonly detail: string,
    /** Hanya 429, 5xx, dan galat jaringan/timeout yang layak dicoba ulang. */
    readonly bisaUlang = false,
  ) {
    super(pesanPengguna);
    this.name = 'JurnalMcpGalat';
  }
}

export const PESAN_BELUM_DIKONFIGURASI =
  'Sambungan ke Mekari Jurnal belum diatur. Hubungi pengelola sistem; sementara itu gunakan impor berkas.';
export const PESAN_TOKEN_SALAH =
  'Akses ke Mekari Jurnal ditolak. Hubungi pengelola sistem; sementara itu gunakan impor berkas.';
export const PESAN_TIDAK_TERJANGKAU =
  'Mekari Jurnal tidak dapat dijangkau saat ini. Coba lagi nanti atau gunakan impor berkas.';
export const PESAN_GALAT_SUMBER =
  'Mekari Jurnal mengembalikan galat. Coba lagi nanti atau gunakan impor berkas.';

/** Menghapus token dan pola header Authorization dari teks yang akan ditulis atau dilempar. */
export function samarkan(teks: string, token?: string): string {
  let hasil = teks.replace(/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1***');
  if (token) hasil = hasil.split(token).join('***');
  return hasil;
}
