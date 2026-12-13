/**
 * Kartu KPI — mengikuti `.kpi.card` pada mockup v1.0: garis merek di atas,
 * label kecil, nilai besar bertabular-nums, keterangan di bawah.
 */
import type { ReactNode } from 'react';
import { gabung } from './kelas';

export interface PropKpi {
  label: ReactNode;
  nilai: ReactNode;
  keterangan?: ReactNode;
  /** Nilai negatif ditampilkan dengan warna bahaya (mockup: `.kpi .v.neg`). */
  negatif?: boolean;
  /**
   * Tanpa bingkai kartu — `.kpi` tanpa `.card` pada mockup, mis. ringkasan dokumen di Kotak
   * Persetujuan (`detail(s)`, nilai 20px).
   */
  polos?: boolean;
  className?: string;
}

export function Kpi({
  label,
  nilai,
  keterangan,
  negatif = false,
  polos = false,
  className,
}: PropKpi) {
  return (
    <div
      className={gabung(
        'px-4 py-3.5',
        !polos &&
          'rounded-kartu border border-garis border-t-[3px] border-t-merek bg-kartu shadow-kartu',
        className,
      )}
    >
      <div className="text-xs text-redup">{label}</div>
      <div
        className={gabung(
          'my-0.5 font-bold tracking-[-0.02em] tabular-nums',
          polos ? 'text-xl' : 'text-2xl',
          negatif && 'text-bahaya',
        )}
      >
        {nilai}
      </div>
      {keterangan ? <div className="text-xs text-redup">{keterangan}</div> : null}
    </div>
  );
}
