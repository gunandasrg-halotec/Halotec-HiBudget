/** Kartu — mengikuti `.card`, `.card .ch`, dan `.card .cb` pada mockup v1.0. */
import type { HTMLAttributes, ReactNode } from 'react';
import { gabung } from './kelas';

export function Kartu({ className, ...sisa }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={gabung('mb-4 rounded-kartu border border-garis bg-kartu shadow-kartu', className)}
      {...sisa}
    />
  );
}

export interface PropKepalaKartu extends HTMLAttributes<HTMLDivElement> {
  judul: ReactNode;
  aksi?: ReactNode;
}

export function KepalaKartu({ judul, aksi, className, ...sisa }: PropKepalaKartu) {
  return (
    <div
      className={gabung(
        'flex items-center justify-between gap-2.5 border-b border-garis2 px-4 py-3 text-sm font-semibold',
        className,
      )}
      {...sisa}
    >
      <span>{judul}</span>
      {aksi ? <span className="flex items-center gap-2">{aksi}</span> : null}
    </div>
  );
}

export function IsiKartu({ className, ...sisa }: HTMLAttributes<HTMLDivElement>) {
  return <div className={gabung('px-4 py-3.5', className)} {...sisa} />;
}
