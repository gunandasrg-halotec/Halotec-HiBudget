/** Pembantu tampilan Dasbor: format Rupiah utuh, ringkasan periode, dan tata letak bagian. */
import type { ReactNode } from 'react';
import { BULAN_PENDEK, formatPersen, formatUang } from '@hibudget/shared';
import { gabung } from '../../komponen';

/** Rupiah penuh (string) → angka untuk grafik; `null` tetap `null`. */
export const angka = (rupiah: string | null): number | null =>
  rupiah === null ? null : Number(rupiah);

/** Rupiah utuh dengan titik ribuan, contoh `29.700.800.000` (K-50); `null` → "—". */
export function tampilRp(rupiah: string | null): string {
  return rupiah === null ? '—' : formatUang(rupiah);
}

export const tampilPersen = (rasio: number | null): string =>
  rasio === null ? '—' : formatPersen(rasio);

export const WARNA = {
  anggaran: '#b9bec7',
  gelap: '#2f3238',
  merek: '#D52B39',
  abu: '#8795a8',
} as const;

export function Bagian({ judul, children }: { judul: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="mt-4.5 mb-2.5 flex items-center gap-2.5">
        <b className="text-[15px]">{judul}</b>
        <span className="h-px flex-1 bg-garis" />
      </div>
      {children}
    </>
  );
}

export function Grid({
  kolom,
  className,
  children,
}: {
  kolom: 'g4' | 'g2' | 'g21';
  className?: string;
  children: ReactNode;
}) {
  const kelas = {
    g4: 'grid-cols-4 max-[1100px]:grid-cols-2',
    g2: 'grid-cols-2 max-[1100px]:grid-cols-1',
    g21: 'grid-cols-[2fr_1fr] max-[1100px]:grid-cols-1',
  }[kolom];
  return <div className={gabung('grid gap-3.5', kelas, className)}>{children}</div>;
}

/** `Jan–Mar` untuk daftar bulan berurutan; `Mar` untuk satu bulan. */
export function rentangBulan(bulan: number[]): string {
  const dari = bulan[0];
  const sampai = bulan[bulan.length - 1];
  if (dari === undefined || sampai === undefined) return '';
  return dari === sampai
    ? BULAN_PENDEK[dari - 1]!
    : `${BULAN_PENDEK[dari - 1]}–${BULAN_PENDEK[sampai - 1]}`;
}
