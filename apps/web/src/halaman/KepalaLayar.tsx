/**
 * Kepala isi halaman — pola `head(judul, keterangan, kode, aksi)` pada mockup v1.0:
 * judul, keterangan, cip kode acuan, dan tombol aksi di kanan.
 */
import type { ReactNode } from 'react';

export interface PropKepalaLayar {
  judul: string;
  keterangan: ReactNode;
  kode: string[];
  aksi?: ReactNode;
}

export function KepalaLayar({ judul, keterangan, kode, aksi }: PropKepalaLayar) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="max-w-[760px]">
        <h1 className="m-0 text-[22px] font-bold tracking-[-0.01em]">{judul}</h1>
        <p className="mt-1 mb-0 text-redup">{keterangan}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-redup">
          {kode.map((k) => (
            <span key={k} className="rounded border border-garis2 px-1.5 py-0.5 font-mono">
              {k}
            </span>
          ))}
        </div>
      </div>
      <span className="flex-1" />
      {aksi}
    </div>
  );
}

/** Pembungkus isi halaman, sama dengan `#page` pada mockup. */
export function IsiHalaman({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1500px] px-6 pt-5.5 pb-14">{children}</div>;
}
