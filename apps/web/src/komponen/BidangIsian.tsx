/** Isian borang — mengikuti `.f label`, `.fl input`, dan `.fl select` pada mockup v1.0. */
import { useId, useState } from 'react';
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { gabung } from './kelas';

export const GAYA_ISIAN = 'rounded-[7px] border border-garis bg-kartu px-2.5 py-1.5';

export interface PropBidang {
  label: ReactNode;
  /** Pesan galat; ditampilkan di bawah isian dan menandai `aria-invalid`. */
  galat?: string;
  petunjuk?: ReactNode;
  children: (prop: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
}

/** Pembungkus satu isian beserta labelnya, galat, dan petunjuk. */
export function Bidang({ label, galat, petunjuk, children }: PropBidang) {
  const id = useId();
  const idPesan = `${id}-pesan`;
  const adaPesan = Boolean(galat ?? petunjuk);

  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-[#4a5753]">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(galat),
        ...(adaPesan ? { 'aria-describedby': idPesan } : {}),
      })}
      {adaPesan ? (
        <small id={idPesan} className={gabung('text-xs', galat ? 'text-bahaya' : 'text-redup')}>
          {galat ?? petunjuk}
        </small>
      ) : null}
    </div>
  );
}

export function Isian({ className, ...sisa }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={gabung(GAYA_ISIAN, className)} {...sisa} />;
}

/**
 * Isian kata sandi dengan tombol mata (US-69, FR-44e): bawaannya tersembunyi, klik menukar
 * `type` antara `password` dan `text` tanpa mengubah nilai. Tiap isian diatur sendiri.
 */
export function IsianKataSandi({
  className,
  ...sisa
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [terlihat, setTerlihat] = useState(false);
  return (
    <div className="relative w-full">
      <input
        className={gabung(GAYA_ISIAN, 'w-full pr-10', className)}
        {...sisa}
        type={terlihat ? 'text' : 'password'}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-redup hover:text-[#25262b] focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        aria-label={terlihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        aria-pressed={terlihat}
        onClick={() => setTerlihat((v) => !v)}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
          {terlihat ? null : <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
}

export function Pilihan({ className, ...sisa }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={gabung(GAYA_ISIAN, className)} {...sisa} />;
}

export function IsianPanjang({ className, ...sisa }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={gabung(GAYA_ISIAN, className)} {...sisa} />;
}
