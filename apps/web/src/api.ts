/** Alamat dasar API; dapat diatur lewat VITE_API_BASE_URL. */
export const ALAMAT_API = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

export interface StatusKesehatan {
  status: string;
  layanan: string;
  versi: string;
  basisData: string;
  waktu: string;
}

export async function ambilKesehatan(): Promise<StatusKesehatan> {
  const res = await fetch(`${ALAMAT_API}/health`, { credentials: 'include' });
  if (!res.ok) throw new Error(`API menjawab ${res.status}`);
  return (await res.json()) as StatusKesehatan;
}
