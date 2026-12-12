/**
 * Rute berbasis tanda pagar (`#/dasbor`), seperti navigasi pada mockup v1.0.
 *
 * Sengaja tanpa pustaka perute: kerangka ini hanya memerlukan satu tingkat jalur.
 * Bila kelak dibutuhkan jalur bersarang atau pemuatan data per rute, bagian ini
 * dapat diganti pustaka perute tanpa menyentuh layar mana pun.
 */
import { useCallback, useEffect, useState } from 'react';

export function jalurSekarang(): string {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return hash.split('?')[0] ?? '';
}

export function pergiKe(kunci: string): void {
  window.location.hash = `#/${kunci}`;
}

/** Jalur aktif, ikut berubah saat tombol maju/mundur peramban ditekan. */
export function useRute(): { jalur: string; pergiKe: (kunci: string) => void } {
  const [jalur, setJalur] = useState(jalurSekarang);

  useEffect(() => {
    const padaUbah = () => setJalur(jalurSekarang());
    window.addEventListener('hashchange', padaUbah);
    return () => window.removeEventListener('hashchange', padaUbah);
  }, []);

  return { jalur, pergiKe: useCallback((kunci: string) => pergiKe(kunci), []) };
}
