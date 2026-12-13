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
    // Mockup `.ph` + `.acts`: tombol aksi tidak menyusut dan rata kanan; di bawah 1100px
    // kepala dibungkus dan tombol pindah ke baris berikut, rata kiri.
    <div className="mb-4 flex flex-wrap items-start gap-4 min-[1101px]:flex-nowrap">
      <div className="max-w-[760px]">
        <h1 className="m-0 text-[22px] font-bold tracking-[-0.01em]">{judul}</h1>
        <p className="mt-1 mb-0 text-redup">{keterangan}</p>
        <div className="mt-1.75 flex flex-wrap gap-1.25">
          {kode.map((k) => (
            <span
              key={k}
              className="rounded-[5px] border border-garis bg-[#fafafb] px-1.5 py-px font-mono text-[11px] font-semibold text-[#55565d]"
            >
              {k}
            </span>
          ))}
        </div>
      </div>
      {aksi ? <div className="min-[1101px]:ml-auto min-[1101px]:shrink-0">{aksi}</div> : null}
    </div>
  );
}

/** Pembungkus isi halaman, sama dengan `#page` pada mockup. */
export function IsiHalaman({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1500px] px-6 pt-5.5 pb-14">{children}</div>;
}
