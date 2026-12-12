/** Catatan / pesan sebaris — mengikuti `.note` pada mockup v1.0. */
import type { HTMLAttributes } from 'react';
import { gabung } from './kelas';

export type RagamCatatan = 'info' | 'ingat' | 'bahaya' | 'ok';

export interface PropCatatan extends HTMLAttributes<HTMLDivElement> {
  ragam?: RagamCatatan;
}

const RAGAM: Record<RagamCatatan, string> = {
  info: 'border-[#c9d8f5] border-l-info bg-info-muda text-[#173a85]',
  ingat: 'border-[#f0d3a0] border-l-ingat bg-ingat-muda text-[#7a4203]',
  bahaya: 'border-[#efc1bd] border-l-bahaya bg-bahaya-muda text-[#8a1c15]',
  ok: 'border-[#bfe3cd] border-l-ok bg-ok-muda text-[#115a35]',
};

export function Catatan({ ragam = 'info', className, role = 'note', ...sisa }: PropCatatan) {
  return (
    <div
      role={role}
      className={gabung(
        'mb-3.5 rounded-lg border border-l-[3px] px-3 py-2.5 text-[13px]',
        RAGAM[ragam],
        className,
      )}
      {...sisa}
    />
  );
}
