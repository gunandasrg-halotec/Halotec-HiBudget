/** Alamat dasar API; dapat diatur lewat VITE_API_BASE_URL. */
export const ALAMAT_API = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

export interface StatusKesehatan {
  status: string;
  layanan: string;
  versi: string;
  basisData: string;
  waktu: string;
}

/** Profil dari `GET /me` (API-03). */
export interface ProfilSaya {
  id: string;
  email: string;
  nama: string;
  peran: string[];
  cakupan: 'all' | 'medan' | 'jakarta';
  super: boolean;
}

export class GalatApi extends Error {
  constructor(
    readonly status: number,
    readonly kode: string | null,
    pesan: string,
  ) {
    super(pesan);
    this.name = 'GalatApi';
  }
}

/**
 * Pemanggil API tunggal. Seluruh permintaan membawa cookie sesi (`credentials: 'include'`);
 * token tidak pernah disentuh JavaScript karena cookienya `httpOnly` (SRS-S02).
 */
async function panggil<T>(jalur: string, pilihan: RequestInit = {}): Promise<T> {
  const res = await fetch(`${ALAMAT_API}${jalur}`, {
    credentials: 'include',
    headers: pilihan.body ? { 'content-type': 'application/json' } : undefined,
    ...pilihan,
  });

  if (!res.ok) {
    let kode: string | null = null;
    let pesan = `API menjawab ${res.status}`;
    try {
      const badan = (await res.json()) as { kode?: string; pesan?: string; message?: string };
      kode = badan.kode ?? null;
      pesan = badan.pesan ?? badan.message ?? pesan;
    } catch {
      // Jawaban tanpa JSON — pesan baku dipakai.
    }
    throw new GalatApi(res.status, kode, pesan);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function ambilKesehatan(): Promise<StatusKesehatan> {
  return panggil<StatusKesehatan>('/health');
}

/** API-01 — masuk; cookie sesi ditetapkan server. */
export function masuk(email: string, kataSandi: string): Promise<ProfilSaya> {
  return panggil<ProfilSaya>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, kataSandi }),
  });
}

/** API-02 — keluar. */
export function keluar(): Promise<{ keluar: true }> {
  return panggil<{ keluar: true }>('/auth/logout', { method: 'POST' });
}

/** API-02 — memperbarui sesi yang hampir berakhir. */
export function perbaruiSesi(): Promise<ProfilSaya> {
  return panggil<ProfilSaya>('/auth/refresh', { method: 'POST' });
}

/** API-03 — profil pengguna yang sedang masuk. */
export function ambilSaya(): Promise<ProfilSaya> {
  return panggil<ProfilSaya>('/me');
}

/** Keadaan satu tautan undangan (US-07, SRS-S09). */
export type KeadaanUndangan =
  | { sah: true; nama: string; email: string; tujuan: 'undangan' | 'setel_ulang' }
  | { sah: false; sebab: 'tidak-dikenal' | 'kedaluwarsa' | 'sudah-dipakai' | 'dibatalkan' };

/** Memeriksa tautan undangan sebelum layar aktivasi digambar. */
export function periksaUndangan(token: string): Promise<KeadaanUndangan> {
  return panggil<KeadaanUndangan>(`/auth/invitation/${encodeURIComponent(token)}`);
}

/** Menetapkan kata sandi lewat tautan undangan. */
export function aktifkanAkun(
  token: string,
  kataSandi: string,
): Promise<{ aktif: true; email: string }> {
  return panggil<{ aktif: true; email: string }>('/auth/activate', {
    method: 'POST',
    body: JSON.stringify({ token, kataSandi }),
  });
}

/** Mengirim (atau mengirim ulang) undangan aktivasi — hanya Admin. */
export function kirimUndangan(
  penggunaId: string,
): Promise<{ kedaluwarsa: string; tautan?: string }> {
  return panggil(`/users/${penggunaId}/invite`, { method: 'POST' });
}

/** US-08 — meminta tautan setel ulang; jawabannya selalu sama. */
export function lupaKataSandi(email: string): Promise<{ pesan: string }> {
  return panggil<{ pesan: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

/** US-08 — menetapkan kata sandi baru lewat tautan setel ulang. */
export function setelUlangKataSandi(
  token: string,
  kataSandi: string,
): Promise<{ aktif: true; email: string }> {
  return panggil<{ aktif: true; email: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, kataSandi }),
  });
}
