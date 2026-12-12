/**
 * Antarmuka penyedia autentikasi (SRS-S03).
 *
 * v1.0 hanya memakai akun lokal (surel + kata sandi, K-37). Penyedia lain —
 * misalnya SSO Google Workspace — dapat ditambahkan kelak dengan menyediakan
 * implementasi lain dari antarmuka ini, tanpa mengubah pengendali maupun penjaga.
 */

export interface IdentitasTerverifikasi {
  penggunaId: string;
  email: string;
  nama: string;
}

export type HasilVerifikasi =
  | { hasil: 'berhasil'; identitas: IdentitasTerverifikasi }
  | { hasil: 'kredensial-salah' }
  | { hasil: 'terkunci'; sampai: Date }
  | { hasil: 'belum-aktif' }
  | { hasil: 'nonaktif' };

export interface PenyediaAuth {
  /** Nama penyedia, tercatat di log audit. */
  readonly nama: string;

  verifikasi(email: string, kataSandi: string): Promise<HasilVerifikasi>;
}

export const PENYEDIA_AUTH = Symbol('PENYEDIA_AUTH');
