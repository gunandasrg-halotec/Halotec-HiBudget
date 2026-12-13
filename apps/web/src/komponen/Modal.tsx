/** Dialog — mengikuti `#modal` pada mockup v1.0. Ditutup dengan Esc atau klik latar. */
import { useEffect } from 'react';
import type { ReactNode } from 'react';

export interface PropModal {
  terbuka: boolean;
  judul: ReactNode;
  onTutup: () => void;
  children: ReactNode;
  kaki?: ReactNode;
  /** Kelas lebar dialog; bawaan 520px (mockup `#modal`). */
  lebar?: string;
}

export function Modal({ terbuka, judul, onTutup, children, kaki, lebar }: PropModal) {
  useEffect(() => {
    if (!terbuka) return;
    const padaTombol = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTutup();
    };
    document.addEventListener('keydown', padaTombol);
    return () => document.removeEventListener('keydown', padaTombol);
  }, [terbuka, onTutup]);

  if (!terbuka) return null;

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-[rgb(15_25_22/0.45)]"
      onClick={onTutup}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof judul === 'string' ? judul : undefined}
        className={`max-h-[90vh] ${lebar ?? 'w-[min(520px,94vw)]'} overflow-auto rounded-xl bg-kartu shadow-[0_20px_60px_rgb(0_0_0/0.3)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="m-0 border-b border-garis2 px-4.5 py-3.5 text-base font-bold">{judul}</h3>
        <div className="px-4.5 py-4">{children}</div>
        {kaki ? (
          <div className="flex justify-end gap-2 border-t border-garis2 px-4.5 py-3">{kaki}</div>
        ) : null}
      </div>
    </div>
  );
}
