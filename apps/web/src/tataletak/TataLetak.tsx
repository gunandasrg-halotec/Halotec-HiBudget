/**
 * Kerangka aplikasi (US-05): menu samping 244px + isi halaman, mengikuti `#shell`
 * pada mockup v1.0. Layar yang belum dibangun menampilkan penanda cerita pembangunnya.
 */
import { useEffect } from 'react';
import type { KodePeran } from '@hibudget/shared';
import { useQuery } from '@tanstack/react-query';
import { ambilKesehatan, ambilSumberData, ambilTahunAnggaran } from '../api';
import { Catatan, Kartu, IsiKartu, KepalaKartu, PenyediaToast } from '../komponen';
import { GaleriKomponen } from '../halaman/GaleriKomponen';
import { HalamanAkun } from '../halaman/HalamanAkun';
import { HalamanAnggaranKas } from '../halaman/HalamanAnggaranKas';
import { HalamanAnggaranVsRealisasi } from '../halaman/HalamanAnggaranVsRealisasi';
import { HalamanAnggaranTahunan } from '../halaman/HalamanAnggaranTahunan';
import { HalamanAsetCapex } from '../halaman/HalamanAsetCapex';
import { HalamanAturanKas } from '../halaman/HalamanAturanKas';
import { HalamanAudit } from '../halaman/HalamanAudit';
import { HalamanPengguna } from '../halaman/HalamanPengguna';
import { HalamanPersetujuan } from '../halaman/HalamanPersetujuan';
import { HalamanProyek } from '../halaman/HalamanProyek';
import { HalamanSinkronisasi } from '../halaman/HalamanSinkronisasi';
import { HalamanPendapatan } from '../halaman/HalamanPendapatan';
import { HalamanLaporanKasMingguan } from '../halaman/HalamanLaporanKasMingguan';
import { HalamanDasbor } from '../halaman/HalamanDasbor';
import { HalamanTahunAnggaran } from '../halaman/HalamanTahunAnggaran';
import { KepalaHalaman, type StatusJurnal } from './KepalaHalaman';
import { MenuSamping } from './MenuSamping';
import { cariMenu, menuAwal, menuUntuk } from './navigasi';
import { useKotakPersetujuan } from './kotak';
import { useRute } from './rute';
import { usePenggunaMasuk } from './sesi';

function HalamanBelumDibangun({ judul, cerita }: { judul: string; cerita: string }) {
  return (
    <Kartu>
      <KepalaKartu judul={judul} />
      <IsiKartu>
        <Catatan>
          Layar ini belum dibangun. Dijadwalkan pada <b>{cerita}</b>; kerangka, menu, dan hak
          lihatnya sudah siap.
        </Catatan>
      </IsiKartu>
    </Kartu>
  );
}

function Isi({ kunci, pergiKe }: { kunci: string; pergiKe: (kunci: string) => void }) {
  if (kunci === 'galeri') return <GaleriKomponen />;
  // Layar yang sudah dibangun menggambar kepala halamannya sendiri (pola `head()` mockup).
  if (kunci === 'user') return <HalamanPengguna />;
  if (kunci === 'audit') return <HalamanAudit />;
  if (kunci === 'tahun') return <HalamanTahunAnggaran />;
  if (kunci === 'akun') return <HalamanAkun />;
  if (kunci === 'proyek') return <HalamanProyek />;
  if (kunci === 'aturan') return <HalamanAturanKas />;
  if (kunci === 'tahunan') return <HalamanAnggaranTahunan />;
  if (kunci === 'kas') return <HalamanAnggaranKas />;
  if (kunci === 'aset') return <HalamanAsetCapex />;
  if (kunci === 'setuju') return <HalamanPersetujuan />;
  if (kunci === 'sync') return <HalamanSinkronisasi />;
  if (kunci === 'avr') return <HalamanAnggaranVsRealisasi />;
  if (kunci === 'pend') return <HalamanPendapatan />;
  if (kunci === 'lapkas') return <HalamanLaporanKasMingguan />;
  if (kunci === 'dasbor') return <HalamanDasbor pergiKe={pergiKe} />;

  const menu = cariMenu(kunci);
  if (!menu) return null;

  return (
    <div className="mx-auto max-w-[1500px] px-6 pt-5.5 pb-14">
      <div className="mb-4">
        <h1 className="m-0 text-[22px] font-bold tracking-[-0.01em]">{menu.label}</h1>
      </div>
      <HalamanBelumDibangun judul={menu.label} cerita={menu.cerita} />
    </div>
  );
}

export function TataLetak() {
  const pengguna = usePenggunaMasuk();
  const peran = pengguna.peran as KodePeran[];
  const { jalur, pergiKe } = useRute();

  // Jalur yang tidak dikenali, atau yang tidak boleh dilihat peran ini, dialihkan
  // ke menu pertama yang tersedia (pola `allowed()` pada mockup).
  const bolehDilihat =
    jalur === 'galeri' || menuUntuk(peran, pengguna.super).some((m) => m.kunci === jalur);
  const tujuan = bolehDilihat ? jalur : menuAwal(peran, pengguna.super).kunci;

  useEffect(() => {
    if (!bolehDilihat) pergiKe(tujuan);
  }, [bolehDilihat, tujuan, pergiKe]);

  const { data } = useQuery({ queryKey: ['kesehatan'], queryFn: ambilKesehatan });
  // "Satu tahun aktif" (US-13): tahun terbaru yang belum ditutup, ditetapkan API.
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });

  // FR-36b — lencana sumber data realisasi dari `GET /sync/source` (sinkron MCP atau impor CSV).
  // Bila status sumber belum terbaca, lencana memakai kesiapan API dan basis data.
  const { data: sumber } = useQuery({ queryKey: ['sumber-data'], queryFn: ambilSumberData });
  const tanggalPendek = (iso: string | null) =>
    (iso ? new Date(iso) : new Date()).toLocaleDateString('id-ID');
  const statusJurnal: StatusJurnal = sumber
    ? sumber.sumber === 'csv'
      ? { keadaan: 'csv', waktu: tanggalPendek(sumber.diperbarui) }
      : sumber.sumber === 'mcp' && sumber.mcpTersedia
        ? { keadaan: 'sinkron', waktu: tanggalPendek(sumber.diperbarui) }
        : { keadaan: 'tidak-tersedia' }
    : data?.basisData === 'ok'
      ? { keadaan: 'sinkron', waktu: new Date().toLocaleDateString('id-ID') }
      : { keadaan: 'tidak-tersedia' };

  // US-33 — lencana jumlah dokumen yang menunggu pada menu Kotak Persetujuan.
  const { data: kotak } = useKotakPersetujuan();

  const judul = tujuan === 'galeri' ? 'Galeri komponen' : (cariMenu(tujuan)?.label ?? '');

  return (
    <PenyediaToast>
      <div className="grid min-h-screen grid-cols-[244px_1fr]">
        <MenuSamping
          jalurAktif={tujuan}
          onPilih={pergiKe}
          jumlahMenunggu={kotak?.jumlahMenungguSaya ?? 0}
        />
        <section className="min-w-0">
          <KepalaHalaman
            judul={judul}
            tahunAnggaran={tahun?.aktif ?? null}
            statusJurnal={statusJurnal}
          />
          <Isi kunci={tujuan} pergiKe={pergiKe} />
        </section>
      </div>
    </PenyediaToast>
  );
}
