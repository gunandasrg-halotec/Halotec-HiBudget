/** Badan galat baku (SRS §7.8). Dipakai pada seluruh pengecualian HTTP. */
export type KodeGalat = 'ERR-01' | 'ERR-02' | 'ERR-03' | 'ERR-04' | 'ERR-05' | 'ERR-06';

export interface BadanGalat {
  kode: KodeGalat;
  pesan: string;
}

export function galat(kode: KodeGalat, pesan: string): BadanGalat {
  return { kode, pesan };
}
