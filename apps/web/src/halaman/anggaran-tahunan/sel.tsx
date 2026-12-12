/**
 * Sel bulanan tabel anggaran tahunan — `inputCells`/`monthCells` pada mockup v1.0.
 * Nilai Rupiah penuh; disimpan saat sel ditinggalkan (blur) atau Enter.
 */
import { useEffect, useState } from 'react';
import { bacaRupiah } from '../HalamanTahunAnggaran';

const LOKAL = 'id-ID';

/** "1500000.00" → "1.500.000"; nilai negatif diberi tanda minus. */
export function angka(nilai: string | number): string {
  return Math.round(Number(nilai)).toLocaleString(LOKAL);
}

/** Jumlah string desimal per bulan (tampilan saja; nilai sah tetap dihitung API). */
export function jumlahkan(daftar: string[][]): number[] {
  return Array.from({ length: 12 }, (_, i) => daftar.reduce((s, b) => s + Number(b[i] ?? 0), 0));
}

export function SelNilai({ nilai, tebal }: { nilai: number | string; tebal?: boolean }) {
  const n = Number(nilai);
  return (
    <td className={`text-right tabular-nums ${n < 0 ? 'text-bahaya' : ''}`}>
      {tebal ? <b>{angka(n)}</b> : angka(n)}
    </td>
  );
}

/** Dua belas sel bulan + total tahun (hanya tampil). */
export function SelBulan({ bulan }: { bulan: (number | string)[] }) {
  const total = bulan.reduce<number>((s, v) => s + Number(v), 0);
  return (
    <>
      {bulan.map((v, i) => (
        <SelNilai key={i} nilai={v} />
      ))}
      <SelNilai nilai={total} tebal />
    </>
  );
}

export function SelIsian({
  nilai,
  label,
  boleh,
  onSimpan,
}: {
  nilai: string;
  label: string;
  boleh: boolean;
  onSimpan: (desimal: string) => void;
}) {
  const [teks, setTeks] = useState(angka(nilai));
  useEffect(() => setTeks(angka(nilai)), [nilai]);

  const simpan = () => {
    const desimal = bacaRupiah(teks);
    if (desimal === null) {
      setTeks(angka(nilai));
      return;
    }
    if (Number(desimal) !== Number(nilai)) onSimpan(desimal);
  };

  return (
    <td className="sel">
      <input
        aria-label={label}
        inputMode="decimal"
        value={teks}
        disabled={!boleh}
        onChange={(e) => {
          const v = e.currentTarget.value;
          setTeks(v);
        }}
        onBlur={simpan}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </td>
  );
}
