/**
 * Kepala halaman — mengikuti `#top` pada mockup v1.0: cip tahun anggaran, remah jalur,
 * lencana status Jurnal, lonceng notifikasi (US-62 — tambahan di luar mockup), lalu pengguna
 * yang sedang masuk beserta tombol keluar.
 */
import { NAMA_CAKUPAN, NAMA_PERAN, type KodeCakupan, type KodePeran } from '@hibudget/shared';
import { Cip, Tombol } from '../komponen';
import { Lonceng } from './Lonceng';
import { NAMA_STATUS_TAHUN, pilihTahun, useTahunTerpilih } from './tahun-terpilih';
import { inisial, usePenggunaMasuk, useSesi } from './sesi';

export type StatusJurnal =
  | { keadaan: 'sinkron'; waktu: string }
  | { keadaan: 'csv'; waktu: string }
  | { keadaan: 'tidak-tersedia' };

export interface PropKepalaHalaman {
  judul: string;
  /** Tahun anggaran aktif (US-13); kosong bila belum ada satu pun. */
  tahunAnggaran: number | null;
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

function namaPeran(peran: string[]): string {
  return peran.map((p) => NAMA_PERAN[p as KodePeran] ?? p).join(' · ');
}

export function KepalaHalaman({ judul, tahunAnggaran, statusJurnal }: PropKepalaHalaman) {
  const pengguna = usePenggunaMasuk();
  const { keluar } = useSesi();
  const { year, daftar, pilih } = useTahunTerpilih();

  return (
    <header className="sticky top-0 z-5 flex items-center gap-3.5 border-b-[3px] border-merek bg-kartu px-6 py-2.5">
      {daftar.length > 0 && year !== null ? (
        // Pemilih tahun (mockup v1.0 rev. 1): daftar tahun beserta statusnya; seluruh layar
        // anggaran, kas, dasbor, dan laporan mengikuti tahun terpilih (PB-04).
        <label className="flex items-center gap-1.5 text-xs text-redup">
          Tahun anggaran
          <select
            aria-label="Tahun anggaran"
            className="rounded border border-garis bg-kartu px-2 py-1 text-sm font-semibold text-tinta"
            value={year}
            onChange={(e) => pilih(Number(e.target.value))}
          >
            {daftar.map((t) => (
              <option key={t.year} value={t.year}>
                {t.year} — {NAMA_STATUS_TAHUN[t.status]}
              </option>
            ))}
          </select>
        </label>
      ) : tahunAnggaran === null ? null : (
        <Cip ragam="merek">Tahun anggaran {tahunAnggaran}</Cip>
      )}
      <span className="text-redup">{judul}</span>
      <span className="flex-1" />
      {lencanaJurnal(statusJurnal)}
      <Lonceng />

      <div className="flex items-center gap-2">
        <div
          aria-hidden="true"
          className="grid h-[30px] w-[30px] place-items-center rounded-full bg-arang text-xs font-bold text-white"
        >
          {inisial(pengguna.nama)}
        </div>
        <div>
          <b className="block text-xs">{pengguna.nama}</b>
          <div className="text-xs text-redup">
            {namaPeran(pengguna.peran)} · {NAMA_CAKUPAN[pengguna.cakupan as KodeCakupan]}
          </div>
        </div>
        <Tombol
          ukuran="kecil"
          onClick={() => {
            pilihTahun(null);
            void keluar();
          }}
        >
          Keluar
        </Tombol>
      </div>
    </header>
  );
}
