/** Cip status — mengikuti `.chip` pada mockup v1.0. */
import type { HTMLAttributes } from 'react';
import { gabung } from './kelas';

export type RagamCip = 'netral' | 'ok' | 'ingat' | 'bahaya' | 'info' | 'merek' | 'gelap';

export interface PropCip extends HTMLAttributes<HTMLSpanElement> {
  ragam?: RagamCip;
}

const RAGAM: Record<RagamCip, string> = {
  netral: 'bg-abu text-[#3a4a60]',
  ok: 'bg-ok-muda text-ok',
  ingat: 'bg-ingat-muda text-ingat',
  bahaya: 'bg-bahaya-muda text-bahaya',
  info: 'bg-info-muda text-info',
  merek: 'bg-merek-muda text-merek-tua',
  gelap: 'bg-arang text-white',
};

export function Cip({ ragam = 'netral', className, ...sisa }: PropCip) {
  return (
    <span
      className={gabung(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        RAGAM[ragam],
        className,
      )}
      {...sisa}
    />
  );
}
