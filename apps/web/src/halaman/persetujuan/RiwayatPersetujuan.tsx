/**
 * Riwayat keputusan dokumen (US-34, FR-26, FR-45, ENT-23, ENT-24).
 *
 * Mockup v1.0 `detail(s)` hanya memuat lini masa "Riwayat & tahap"; daftar ini ditambahkan tepat
 * di bawahnya dengan gaya lini masa yang sama (`.tl`, `li.rej` untuk penolakan). Hanya membaca:
 * riwayat tidak dapat diubah.
 */
import { useQuery } from '@tanstack/react-query';
import {
  NAMA_PERISTIWA_RIWAYAT,
  type EntriRiwayatPersetujuan,
  type JenisDokumenPersetujuan,
} from '@hibudget/shared';
import { GalatApi, ambilRiwayatPersetujuan } from '../../api';
import { Catatan } from '../../komponen';
import { waktuLog } from '../HalamanAudit';

export const kunciRiwayat = (jenis: JenisDokumenPersetujuan, id: string) =>
  ['riwayat-persetujuan', jenis, id] as const;

/** Mis. "Ditolak — tahap 1". */
function judulEntri(e: EntriRiwayatPersetujuan): string {
  const label = NAMA_PERISTIWA_RIWAYAT[e.peristiwa];
  return e.tahap ? `${label} — tahap ${e.tahap}` : label;
}

/** Mis. "Budi · GAF Manajer". */
function pelakuEntri(e: EntriRiwayatPersetujuan): string {
  return [e.pelaku.nama ?? 'Pengguna tidak dikenal', e.namaPeran].filter(Boolean).join(' · ');
}

const KELAS: Record<EntriRiwayatPersetujuan['peristiwa'], string> = {
  diajukan: 'selesai',
  disetujui: 'selesai',
  ditolak: 'tolak',
  ditutup: '',
  dibuka: 'menunggu',
};

/** Daftar riwayat murni (tanpa pengambilan data), urut dari yang terlama. */
export function DaftarRiwayatPersetujuan({ entri }: { entri: readonly EntriRiwayatPersetujuan[] }) {
  if (entri.length === 0) return <p className="mb-3.5 text-sm text-redup">Belum ada riwayat.</p>;
  return (
    <ul className="lini-masa" aria-label="Riwayat keputusan">
      {entri.map((e, i) => (
        <li key={`${e.waktu}-${i}`} className={KELAS[e.peristiwa]}>
          <b>{judulEntri(e)}</b>
          <small>
            <span className="font-mono">{waktuLog(e.waktu)}</span> · {pelakuEntri(e)}
          </small>
          {e.alasan ? (
            <small>
              {e.peristiwa === 'ditutup' ? 'Catatan' : 'Alasan'}: {e.alasan}
            </small>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Riwayat keputusan dokumen dari `GET /approvals/:jenis/:id/history`. */
export function RiwayatPersetujuan({ jenis, id }: { jenis: JenisDokumenPersetujuan; id: string }) {
  const { data, error, isPending } = useQuery({
    queryKey: kunciRiwayat(jenis, id),
    queryFn: () => ambilRiwayatPersetujuan(jenis, id),
  });
  return (
    <section aria-labelledby={`riwayat-${id}`}>
      <div id={`riwayat-${id}`} className="mt-1 mb-1.5 font-bold">
        Riwayat keputusan
      </div>
      {error ? (
        <Catatan ragam="bahaya">
          {error instanceof GalatApi ? error.message : 'Riwayat gagal dimuat. Coba lagi.'}
        </Catatan>
      ) : isPending ? (
        <p className="mb-3.5 text-sm text-redup">Memuat riwayat…</p>
      ) : (
        <DaftarRiwayatPersetujuan entri={data} />
      )}
    </section>
  );
}
