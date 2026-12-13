/**
 * FR-36b — penanda sumber data pada layar realisasi: bila realisasi berasal dari impor CSV
 * buku besar, layar menyebut berkas, periode, dan waktunya (mockup `mcpDown`).
 */
import { useQuery } from '@tanstack/react-query';
import { ambilSumberData } from '../api';
import { Catatan } from './Catatan';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function periode(dari: string | null, sampai: string | null): string {
  if (!dari || !sampai) return '—';
  const [t1, b1] = dari.split('-').map(Number);
  const [, b2] = sampai.split('-').map(Number);
  return `${BULAN[(b1 ?? 1) - 1]}–${BULAN[(b2 ?? 1) - 1]} ${t1}`;
}

export function PenandaSumberData() {
  const { data } = useQuery({ queryKey: ['sumber-data'], queryFn: ambilSumberData });
  if (!data || data.sumber !== 'csv') return null;
  const w = data.diperbarui ? new Date(data.diperbarui) : null;
  const waktu = w ? `${w.getDate()} ${BULAN[w.getMonth()]} ${w.getFullYear()}` : '—';
  return (
    <Catatan data-testid="penanda-sumber">
      <b>
        {data.mcpTersedia
          ? 'Data realisasi berasal dari impor CSV buku besar.'
          : 'MCP Jurnal tidak tersedia — data realisasi berasal dari impor CSV buku besar.'}
      </b>{' '}
      Periode {periode(data.periodeDari, data.periodeSampai)}
      {data.berkas ? (
        <>
          , berkas <span className="font-mono">{data.berkas}</span>
        </>
      ) : null}
      , diimpor {waktu}
      {data.oleh ? <> oleh {data.oleh}</> : null}. Sinkron MCP berikutnya yang berhasil mengambil
      alih.
    </Catatan>
  );
}
