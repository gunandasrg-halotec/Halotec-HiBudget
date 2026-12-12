/** Tautan teks untuk tindakan baris tabel (mockup v1.0). */
import type { ButtonHTMLAttributes } from 'react';

/**
 * Tindakan baris berupa tautan teks yang dipisah titik tengah, seperti kolom terakhir
 * tabel pengguna pada mockup v1.0. Tetap `<button>` agar dapat dinonaktifkan dan terbaca
 * pembaca layar sebagai tindakan, bukan perpindahan halaman.
 */
export function TombolTautan({
  warna = 'biasa',
  className,
  ...sisa
}: ButtonHTMLAttributes<HTMLButtonElement> & { warna?: 'biasa' | 'ok' | 'bahaya' }) {
  const KELAS_WARNA = { biasa: 'text-merek-tua', ok: 'text-ok', bahaya: 'text-bahaya' };
  return (
    <button
      type="button"
      {...sisa}
      className={[
        'cursor-pointer bg-transparent p-0 underline underline-offset-2',
        'disabled:cursor-not-allowed disabled:no-underline disabled:opacity-45',
        KELAS_WARNA[warna],
        className ?? '',
      ].join(' ')}
    />
  );
}
