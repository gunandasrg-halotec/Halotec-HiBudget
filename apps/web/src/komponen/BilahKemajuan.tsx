/** Bilah kemajuan — mengikuti `.bar` pada mockup v1.0. */
import { gabung } from './kelas';

export type RagamBilah = 'netral' | 'ok' | 'ingat' | 'bahaya';

export interface PropBilah {
  /** Nilai 0–100; nilai di luar rentang dipangkas. */
  persen: number;
  ragam?: RagamBilah;
  label?: string;
  className?: string;
}

const RAGAM: Record<RagamBilah, string> = {
  netral: 'bg-arang',
  ok: 'bg-ok',
  ingat: 'bg-[#e09a1f]',
  bahaya: 'bg-bahaya',
};

export function BilahKemajuan({ persen, ragam = 'netral', label, className }: PropBilah) {
  const nilai = Math.min(100, Math.max(0, persen));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(nilai)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={gabung('h-2 min-w-[70px] overflow-hidden rounded-[5px] bg-[#e2e9f2]', className)}
    >
      <div className={gabung('h-full', RAGAM[ragam])} style={{ width: `${nilai}%` }} />
    </div>
  );
}
