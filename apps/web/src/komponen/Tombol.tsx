/** Tombol — mengikuti `.btn` pada mockup v1.0 (K-01). */
import type { ButtonHTMLAttributes } from 'react';
import { gabung } from './kelas';

export type RagamTombol = 'biasa' | 'utama' | 'ok' | 'bahaya';
export type UkuranTombol = 'sedang' | 'kecil';

export interface PropTombol extends ButtonHTMLAttributes<HTMLButtonElement> {
  ragam?: RagamTombol;
  ukuran?: UkuranTombol;
}

const RAGAM: Record<RagamTombol, string> = {
  biasa: 'border-garis bg-kartu text-tinta hover:bg-abu',
  utama: 'border-merek bg-merek text-white hover:bg-merek-tua',
  ok: 'border-ok bg-ok text-white hover:brightness-95',
  bahaya: 'border-[#e3a5aa] bg-kartu text-bahaya hover:bg-bahaya-muda',
};

const UKURAN: Record<UkuranTombol, string> = {
  sedang: 'px-[13px] py-[7px]',
  kecil: 'px-[9px] py-[3px] text-xs',
};

export function Tombol({
  ragam = 'biasa',
  ukuran = 'sedang',
  className,
  type = 'button',
  ...sisa
}: PropTombol) {
  return (
    <button
      type={type}
      className={gabung(
        'cursor-pointer rounded-lg border font-semibold disabled:cursor-not-allowed disabled:opacity-45',
        RAGAM[ragam],
        UKURAN[ukuran],
        className,
      )}
      {...sisa}
    />
  );
}
