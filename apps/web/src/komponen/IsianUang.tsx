/**
 * US-100 (SRS-U07a, BR-12a) — isian nilai Rupiah yang memformat `#.###` sambil diketik.
 *
 * Satu komponen dipakai semua layar. Nilainya tetap teks berformat (`"1.234.567"`), dibaca
 * kembali dengan `rupiahDariIsian` (membuang pemisah) sebelum disimpan; isian kosong berarti nol.
 * Posisi kursor dijaga: menyisipkan atau menghapus angka di tengah tidak melompatkan kursor.
 */
import { useLayoutEffect, useRef } from 'react';
import type { ChangeEvent, InputHTMLAttributes } from 'react';
import { formatKetikUang } from '@hibudget/shared';
import { gabung } from './kelas';
import { GAYA_ISIAN } from './BidangIsian';

export interface PropIsianUang extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
> {
  /** Teks isian yang sudah berformat. */
  value: string;
  /** Menerima teks berformat baru, bukan event. */
  onChange: (teks: string) => void;
  bolehNegatif?: boolean;
  /** `false` untuk sel tabel yang diberi gaya oleh CSS tabel (tanpa kotak isian borang). */
  bergaya?: boolean;
}

export function IsianUang({
  value,
  onChange,
  bolehNegatif = false,
  bergaya = true,
  className,
  ...sisa
}: PropIsianUang) {
  const ref = useRef<HTMLInputElement>(null);
  const kursorTertunda = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && kursorTertunda.current !== null) {
      if (document.activeElement === el) {
        el.setSelectionRange(kursorTertunda.current, kursorTertunda.current);
      }
      kursorTertunda.current = null;
    }
  });

  const tangani = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const { teks, kursor } = formatKetikUang(
      el.value,
      el.selectionStart ?? el.value.length,
      bolehNegatif,
    );
    kursorTertunda.current = kursor;
    // Bila teks hasil sama dengan `value`, React tidak merender ulang; pulihkan kursor langsung.
    if (teks === value) {
      el.value = teks;
      el.setSelectionRange(kursor, kursor);
      kursorTertunda.current = null;
    }
    onChange(teks);
  };

  return (
    <input
      ref={ref}
      inputMode="numeric"
      autoComplete="off"
      className={bergaya ? gabung(GAYA_ISIAN, className) : className}
      {...sisa}
      value={value}
      onChange={tangani}
    />
  );
}
