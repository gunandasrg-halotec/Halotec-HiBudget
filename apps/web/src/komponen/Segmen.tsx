/** Pilihan bersegmen — mengikuti `.seg` pada mockup v1.0. */
import { gabung } from './kelas';

export interface ItemSegmen {
  kunci: string;
  label: string;
}

export interface PropSegmen {
  item: ItemSegmen[];
  aktif: string;
  onPilih: (kunci: string) => void;
  'aria-label'?: string;
  className?: string;
}

export function Segmen({ item, aktif, onPilih, className, ...sisa }: PropSegmen) {
  return (
    <div
      role="group"
      aria-label={sisa['aria-label']}
      className={gabung(
        'inline-flex overflow-hidden rounded-lg border border-garis bg-kartu',
        className,
      )}
    >
      {item.map((s, urutan) => {
        const terpilih = s.kunci === aktif;
        return (
          <button
            key={s.kunci}
            type="button"
            aria-pressed={terpilih}
            onClick={() => onPilih(s.kunci)}
            className={gabung(
              'cursor-pointer px-3 py-1.5 text-[13px] font-semibold',
              urutan < item.length - 1 && 'border-r border-garis',
              terpilih ? 'bg-merek text-white' : 'text-redup',
            )}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
