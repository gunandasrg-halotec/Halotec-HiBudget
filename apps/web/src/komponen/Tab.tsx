/** Tab halaman — mengikuti `.tabs` pada mockup v1.0. */
import { gabung } from './kelas';

export interface ItemTab {
  kunci: string;
  label: string;
}

export interface PropTab {
  item: ItemTab[];
  aktif: string;
  onPilih: (kunci: string) => void;
  className?: string;
}

export function Tab({ item, aktif, onPilih, className }: PropTab) {
  return (
    <div
      role="tablist"
      className={gabung('mb-3.5 flex flex-wrap gap-0.5 border-b border-garis', className)}
    >
      {item.map((t) => {
        const terpilih = t.kunci === aktif;
        return (
          <button
            key={t.kunci}
            type="button"
            role="tab"
            aria-selected={terpilih}
            onClick={() => onPilih(t.kunci)}
            className={gabung(
              'cursor-pointer border-b-2 px-3.5 py-2 font-semibold',
              terpilih ? 'border-merek text-merek' : 'border-transparent text-redup',
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
