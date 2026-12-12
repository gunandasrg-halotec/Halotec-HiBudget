/**
 * Tabel — pembungkus tipis di atas kelas `.tabel` (lihat `index.css`), yang menyalin
 * gaya tabel seragam mockup v1.0: kepala merek menempel, garis kolom tegas,
 * baris selang-seling, dan baris khusus kelompok/jumlah/bagian.
 */
import type { HTMLAttributes, TableHTMLAttributes } from 'react';
import { gabung } from './kelas';

export function BungkusTabel({ className, ...sisa }: HTMLAttributes<HTMLDivElement>) {
  return <div className={gabung('tabel-bungkus', className)} {...sisa} />;
}

export function Tabel({ className, ...sisa }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={gabung('tabel', className)} {...sisa} />;
}

export type RagamBaris = 'biasa' | 'selang' | 'kelompok' | 'jumlah' | 'bagian' | 'sorot';

export interface PropBaris extends HTMLAttributes<HTMLTableRowElement> {
  ragam?: RagamBaris;
}

/** Baris tabel; `ragam` memilih gaya baris khusus dari mockup. */
export function Baris({ ragam = 'biasa', className, ...sisa }: PropBaris) {
  return <tr className={gabung(ragam !== 'biasa' && ragam, className)} {...sisa} />;
}
