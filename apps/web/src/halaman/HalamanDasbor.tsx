/**
 * Dasbor (US-53…US-55, FR-46…FR-57) — mockup v1.0 `P.dasbor`. Empat bagian berurutan:
 * Pendapatan, Biaya dan laba, Kas dan CAPEX, Status dokumen; seluruhnya (kecuali Status
 * dokumen) mengikuti filter periode (RUL-26). Realisasi yang belum ada tampil "—" disertai
 * pemberitahuan, tidak pernah digambar sebagai nol (FR-53).
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BULAN_PENDEK, PERIODE } from '@hibudget/shared';
import { ambilDasbor, ambilTahunAnggaran, type Dasbor, type KodePeriodeDasbor } from '../api';
import { Catatan, Cip, PenandaSumberData, Segmen } from '../komponen';
import { KepalaLayar, IsiHalaman } from './KepalaLayar';
import { PesanPersetujuanDasbor } from './PesanPersetujuanDasbor';
import { BagianBiayaLaba } from './dasbor/BagianBiayaLaba';
import { BagianKasCapex, KartuStatusDokumen, PesanPeranDasbor } from './dasbor/BagianKasStatus';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { BagianPendapatan } from './dasbor/BagianPendapatan';
import { rentangBulan } from './dasbor/pembantu';

/** `Tahun 2027 (Jan–Des)` — label periode pada judul dan penanda (FR-57). */
export function labelPeriode(d: Pick<Dasbor, 'tahun' | 'periode'>): string {
  const { dari, sampai, kode, label } = d.periode;
  const rentang = `${BULAN_PENDEK[dari - 1]}–${BULAN_PENDEK[sampai - 1]}`;
  return `${kode === 'tahun' ? 'Tahun' : label} ${d.tahun} (${rentang})`;
}

function PemberitahuanRealisasi({ d }: { d: Dasbor }) {
  const { periode, realisasi } = d;
  if (realisasi.sebab) {
    return (
      <Catatan ragam="ingat">
        <b>Realisasi belum tersedia.</b> {realisasi.sebab} Hanya anggaran yang ditampilkan.
      </Catatan>
    );
  }
  if (periode.status === 'kosong') {
    return (
      <Catatan>
        {realisasi.bulanTerakhir
          ? `Periode ini belum memiliki realisasi (realisasi dari Jurnal tersedia s.d. ${BULAN_PENDEK[realisasi.bulanTerakhir - 1]} ${d.tahun}). Hanya anggaran yang ditampilkan.`
          : `Belum ada realisasi dari Jurnal untuk tahun ${d.tahun}. Hanya anggaran yang ditampilkan.`}
      </Catatan>
    );
  }
  if (periode.status === 'sebagian') {
    return (
      <Catatan>
        Periode berjalan: realisasi baru tersedia {rentangBulan(periode.terealisasi)} {d.tahun}{' '}
        (dari {periode.bulan.length} bulan). Serapan dan persentase dihitung terhadap{' '}
        <b>anggaran periode penuh</b>.
      </Catatan>
    );
  }
  return null;
}

export function HalamanDasbor({ pergiKe }: { pergiKe: (kunci: string) => void }) {
  const pengguna = usePenggunaMasuk();
  const [periode, setPeriode] = useState<KodePeriodeDasbor>('tahun');
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const { year: aktif } = useTahunTerpilih();
  const { data: d, error } = useQuery({
    queryKey: ['dasbor', aktif, periode],
    queryFn: () => ambilDasbor(aktif!, periode),
    enabled: aktif !== null,
  });

  const keterangan = d ? (
    <>
      Anggaran tahunan {d.tahun} dan realisasi dari Jurnal. Periode: <b>{labelPeriode(d)}</b>.
      Rupiah — angka dalam juta.
    </>
  ) : (
    'Anggaran tahunan dan realisasi dari Jurnal.'
  );

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Dasbor"
        keterangan={keterangan}
        kode={['FR-38', 'FR-39', 'FR-40', 'FR-46…FR-53', 'FR-57', 'BR-05', 'BR-14', 'K-17', 'K-35']}
      />
      <PenandaSumberData />
      <PesanPersetujuanDasbor onBuka={() => pergiKe('setuju')} />
      {d ? (
        <PesanPeranDasbor
          d={d}
          peran={pengguna.peran}
          cakupan={pengguna.cakupan}
          pergiKe={pergiKe}
        />
      ) : null}
      {tahun && aktif === null ? (
        <Catatan ragam="ingat">
          Belum ada tahun anggaran. Dasbor tampil setelah tahun dibuat.
        </Catatan>
      ) : null}
      {error ? <Catatan ragam="bahaya">Dasbor tidak dapat dimuat.</Catatan> : null}

      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <span>
          <b>Periode</b>
        </span>
        <Segmen
          aria-label="Periode dasbor"
          aktif={periode}
          onPilih={(k) => setPeriode(k as KodePeriodeDasbor)}
          item={PERIODE.map((p) => ({ kunci: p.kode, label: p.label }))}
        />
        {d ? <Cip ragam="info">{labelPeriode(d)}</Cip> : null}
      </div>

      {d ? (
        <>
          <PemberitahuanRealisasi d={d} />
          <BagianPendapatan d={d} pergiKe={pergiKe} />
          <BagianBiayaLaba d={d} />
          <BagianKasCapex d={d} />
          <KartuStatusDokumen d={d} />
        </>
      ) : null}
    </IsiHalaman>
  );
}
