/** Grafik batang kelompok "Total: anggaran, invoice, kas" (mockup `svgBars`, FR-55). */
import { BULAN_PENDEK, formatJutaRp } from '@hibudget/shared';

export interface DeretGrafik {
  nama: string;
  warna: string;
  /** Per bulan (rupiah penuh); `null` tidak digambar. */
  nilai: (number | null)[];
}

export function GrafikPendapatan({ bulan, deret }: { bulan: number[]; deret: DeretGrafik[] }) {
  const L = 520;
  const T = 220;
  const kiri = 8;
  const atas = 10;
  const bawah = 24;
  const maks = Math.max(1, ...deret.flatMap((d) => bulan.map((b) => d.nilai[b - 1] ?? 0)));
  const lebarGrup = (L - kiri) / bulan.length;
  const lebarBatang = Math.min(22, (lebarGrup - 8) / deret.length);
  const tinggi = T - atas - bawah;
  return (
    <div>
      <svg
        viewBox={`0 0 ${L} ${T}`}
        role="img"
        aria-label="Grafik anggaran, invoice, dan kas"
        className="w-full"
      >
        <line x1={kiri} x2={L} y1={T - bawah} y2={T - bawah} stroke="#cfd6e0" />
        {bulan.map((b, gi) => {
          const x0 = kiri + gi * lebarGrup + (lebarGrup - lebarBatang * deret.length) / 2;
          return (
            <g key={b}>
              {deret.map((d, di) => {
                const v = d.nilai[b - 1];
                if (v == null) return null;
                const h = (Math.max(0, v) / maks) * tinggi;
                return (
                  <rect
                    key={d.nama}
                    x={x0 + di * lebarBatang}
                    y={T - bawah - h}
                    width={lebarBatang - 1}
                    height={h}
                    fill={d.warna}
                  >
                    <title>{`${d.nama} ${BULAN_PENDEK[b - 1]}: ${formatJutaRp(v)} jt`}</title>
                  </rect>
                );
              })}
              <text
                x={kiri + gi * lebarGrup + lebarGrup / 2}
                y={T - 8}
                textAnchor="middle"
                fontSize="11"
                fill="#6b7a90"
              >
                {BULAN_PENDEK[b - 1]}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 text-xs text-redup">
        {deret.map((d) => (
          <span key={d.nama} className="inline-flex items-center gap-1.5">
            <i className="inline-block size-2.5 rounded-sm" style={{ background: d.warna }} />
            {d.nama}
          </span>
        ))}
      </div>
    </div>
  );
}
