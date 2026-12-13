/**
 * Grafik SVG Dasbor — `svgBars`, `svgLine`, dan `legend` pada mockup v1.0 (US-53…US-55).
 * Nilai dalam juta rupiah; `null` = tidak ada realisasi, tidak digambar (FR-53).
 */
import { formatJuta } from '@hibudget/shared';

export interface DeretGrafik {
  nama: string;
  warna: string;
  /** Juta rupiah per label; `null` = tidak digambar. */
  data: (number | null)[];
  putus?: boolean;
}

const sumbu = (nilai: number) => formatJuta(nilai).replace(' jt', '').replace(' M', 'M');

export function Legenda({ item }: { item: { nama: string; warna: string }[] }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-3.5 text-xs text-redup">
      {item.map((x) => (
        <span key={x.nama}>
          <i
            className="mr-1.25 inline-block h-2.5 w-2.5 rounded-xs align-[-1px]"
            style={{ background: x.warna }}
          />
          {x.nama}
        </span>
      ))}
    </div>
  );
}

export function GrafikBatang({
  label,
  deret,
  tinggi = 220,
  judul,
}: {
  label: string[];
  deret: DeretGrafik[];
  tinggi?: number;
  judul: string;
}) {
  const w = 640;
  const pl = 44;
  const pb = 22;
  const pt = 10;
  const maks = Math.max(1, ...deret.flatMap((s) => s.data.map((v) => v ?? 0))) * 1.1;
  const bw = (w - pl) / Math.max(1, label.length);
  const k = Math.max(1, deret.length);
  const gw = (bw * 0.7) / k;
  return (
    <svg viewBox={`0 0 ${w} ${tinggi}`} width="100%" role="img" aria-label={judul}>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = pt + (tinggi - pt - pb) * (1 - i / 4);
        return (
          <g key={i}>
            <line x1={pl} x2={w} y1={y} y2={y} stroke="#e5e9e7" />
            <text x={pl - 6} y={y + 4} fontSize="10" fill="#7a8581" textAnchor="end">
              {sumbu((maks * i) / 4)}
            </text>
          </g>
        );
      })}
      {deret.map((s, j) =>
        s.data.map((v, i) => {
          if (v === null) return null;
          const bh = ((tinggi - pt - pb) * v) / maks;
          const x = pl + i * bw + bw * 0.15 + j * gw;
          return (
            <rect
              key={`${s.nama}-${i}`}
              x={x}
              y={tinggi - pb - Math.max(0, bh)}
              width={Math.max(1, gw - 2)}
              height={Math.max(0, bh)}
              rx="2"
              fill={s.warna}
            />
          );
        }),
      )}
      {label.map((l, i) => (
        <text
          key={l}
          x={pl + i * bw + bw / 2}
          y={tinggi - 6}
          fontSize="10"
          fill="#7a8581"
          textAnchor="middle"
        >
          {l}
        </text>
      ))}
    </svg>
  );
}

export function GrafikGaris({
  label,
  deret,
  tinggi = 200,
  judul,
}: {
  label: string[];
  deret: DeretGrafik[];
  tinggi?: number;
  judul: string;
}) {
  const w = 640;
  const pl = 50;
  const pb = 22;
  const pt = 10;
  const semua = deret.flatMap((s) => s.data.filter((v): v is number => v !== null));
  const mn = Math.min(0, ...semua);
  const mx = Math.max(1, ...semua) * 1.1;
  const sx = (i: number) => pl + ((w - pl - 10) * i) / Math.max(1, label.length - 1);
  const sy = (v: number) => pt + (tinggi - pt - pb) * (1 - (v - mn) / (mx - mn));
  return (
    <svg viewBox={`0 0 ${w} ${tinggi}`} width="100%" role="img" aria-label={judul}>
      {[0, 1, 2, 3, 4].map((i) => {
        const v = mn + ((mx - mn) * i) / 4;
        return (
          <g key={i}>
            <line x1={pl} x2={w} y1={sy(v)} y2={sy(v)} stroke="#e5e9e7" />
            <text x={pl - 6} y={sy(v) + 4} fontSize="10" fill="#7a8581" textAnchor="end">
              {sumbu(v)}
            </text>
          </g>
        );
      })}
      {deret.map((s) => {
        const titik = s.data
          .map((v, i) => (v === null ? null : ([sx(i), sy(v)] as const)))
          .filter((p): p is readonly [number, number] => p !== null);
        return (
          <g key={s.nama}>
            <polyline
              fill="none"
              stroke={s.warna}
              strokeWidth="2.2"
              strokeDasharray={s.putus ? '5 4' : undefined}
              points={titik.map((p) => p.join(',')).join(' ')}
            />
            {titik.map((p) => (
              <circle key={p.join('-')} cx={p[0]} cy={p[1]} r="3" fill={s.warna} />
            ))}
          </g>
        );
      })}
      {label.map((l, i) => (
        <text key={l} x={sx(i)} y={tinggi - 6} fontSize="10" fill="#7a8581" textAnchor="middle">
          {l}
        </text>
      ))}
    </svg>
  );
}
