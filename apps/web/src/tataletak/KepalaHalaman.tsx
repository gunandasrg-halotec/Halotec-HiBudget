/**
 * Kepala halaman — mengikuti `#top` pada mockup v1.0: cip tahun anggaran, remah jalur,
 * lencana status Jurnal, lalu pengguna yang sedang masuk.
 */
import { KODE_PERAN, NAMA_PERAN, NAMA_CAKUPAN } from '@hibudget/shared';
import type { KodePeran } from '@hibudget/shared';
import { Cip } from '../komponen';
import { inisial, useSesi } from './sesi';

export type StatusJurnal =
  | { keadaan: 'sinkron'; waktu: string }
  | { keadaan: 'csv'; waktu: string }
  | { keadaan: 'tidak-tersedia' };

export interface PropKepalaHalaman {
  judul: string;
  tahunAnggaran: number;
  statusJurnal: StatusJurnal;
}

function lencanaJurnal(status: StatusJurnal) {
  if (status.keadaan === 'sinkron') {
    return <Cip ragam="info">Jurnal: sinkron {status.waktu}</Cip>;
  }
  if (status.keadaan === 'csv') {
    return <Cip ragam="ingat">Jurnal: impor CSV {status.waktu}</Cip>;
  }
  return <Cip ragam="bahaya">Jurnal: tidak tersedia</Cip>;
}

export function KepalaHalaman({ judul, tahunAnggaran, statusJurnal }: PropKepalaHalaman) {
  const { pengguna, gantiPeran } = useSesi();

  return (
    <header className="sticky top-0 z-5 flex items-center gap-3.5 border-b-[3px] border-merek bg-kartu px-6 py-2.5">
      <Cip ragam="merek">Tahun anggaran {tahunAnggaran}</Cip>
      <span className="text-redup">{judul}</span>
      <span className="flex-1" />
      {lencanaJurnal(statusJurnal)}

      <div className="flex items-center gap-2">
        <div className="grid h-[30px] w-[30px] place-items-center rounded-full bg-arang text-xs font-bold text-white">
          {inisial(pengguna.nama)}
        </div>
        <div>
          {/* Sementara sampai US-06: peran dapat diganti untuk memperagakan hak akses. */}
          <label className="block text-xs font-semibold">
            <span className="sr-only">Peran yang diperagakan</span>
            <select
              value={pengguna.peran}
              onChange={(e) => gantiPeran(e.target.value as KodePeran)}
              className="rounded-md border border-garis bg-kartu px-1.5 py-0.5 text-xs font-semibold"
            >
              {KODE_PERAN.map((p) => (
                <option key={p} value={p}>
                  {NAMA_PERAN[p]}
                </option>
              ))}
            </select>
          </label>
          <div className="text-xs text-redup">{NAMA_CAKUPAN[pengguna.cakupan]}</div>
        </div>
      </div>
    </header>
  );
}
