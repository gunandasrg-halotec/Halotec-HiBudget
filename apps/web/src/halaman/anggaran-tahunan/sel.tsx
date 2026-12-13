/**
 * Sel bulanan tabel anggaran tahunan — `inputCells`/`monthCells` pada mockup v1.0.
 * Ditampilkan dan diisi dalam **juta rupiah** (SRS-U07); disimpan rupiah penuh. Nilai
 * disimpan saat sel ditinggalkan (blur) atau Enter, dan hanya bila isinya diubah.
 */
import { useEffect, useState } from 'react';
import { formatJutaRp, isianJuta, rupiahDariJuta } from '@hibudget/shared';

/** Rupiah → teks juta satu desimal, contoh "416666667.00" → "416,7". */
export const juta = formatJutaRp;

/** Jumlah string desimal per bulan (tampilan saja; nilai sah tetap dihitung API). */
export function jumlahkan(daftar: string[][]): number[] {
  return Array.from({ length: 12 }, (_, i) => daftar.reduce((s, b) => s + Number(b[i] ?? 0), 0));
}

export function SelNilai({ nilai, tebal }: { nilai: number | string; tebal?: boolean }) {
  const n = Number(nilai);
  return (
    <td className={`text-right tabular-nums ${n < 0 ? 'text-bahaya' : ''}`}>
      {tebal ? <b>{juta(n)}</b> : juta(n)}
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
  onSimpan: (rupiah: string) => void;
}) {
  const awal = isianJuta(nilai);
  const [teks, setTeks] = useState(awal);
  useEffect(() => setTeks(awal), [awal]);

  const simpan = () => {
    if (teks === awal) return;
    const rupiah = rupiahDariJuta(teks);
    if (rupiah === null) {
      setTeks(awal);
      return;
    }
    if (Number(rupiah) !== Number(nilai)) onSimpan(rupiah);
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
