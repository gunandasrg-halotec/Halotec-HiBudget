/** Isian borang — mengikuti `.f label`, `.fl input`, dan `.fl select` pada mockup v1.0. */
import { useId } from 'react';
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { gabung } from './kelas';

const GAYA_ISIAN = 'rounded-[7px] border border-garis bg-kartu px-2.5 py-1.5';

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

export function Pilihan({ className, ...sisa }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={gabung(GAYA_ISIAN, className)} {...sisa} />;
}

export function IsianPanjang({ className, ...sisa }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={gabung(GAYA_ISIAN, className)} {...sisa} />;
}
