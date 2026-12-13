/**
 * Layar Anggaran Tahunan (US-19, FR-06…FR-14, FR-14a, FR-14j, BR-01, BR-02) — kerangka
 * `P.tahunan` pada mockup v1.0: judul tahun, cip versi dan status, alur persetujuan,
 * catatan menurut keadaan dokumen, dan tujuh tab.
 *
 * Isi tiap tab dibangun ceritanya masing-masing (Pendapatan US-20, HPP/Beban/Lain US-21,
 * CAPEX US-22, Laba Rugi US-23, Kas Tahunan US-35). Tombol transisi status (API-17) ada di
 * `TombolTransisi` (Sprint 4).
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  NAMA_STATUS_TAMPIL,
  penyusunUtama,
  type KodePeran,
  type StatusTampilTahunan,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilAnggaranTahunan,
  ambilTahunAnggaran,
  type RingkasanAnggaranTahunan,
} from '../api';
import { Catatan, Cip, Tab, Tombol, type ItemTab, type RagamCip } from '../komponen';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { TombolSalin } from './anggaran-tahunan/TombolSalin';
import { TombolEkspor, TombolImporExcel } from './anggaran-tahunan/TombolExcel';
import { TombolTransisi } from './anggaran-tahunan/TombolTransisi';
import { TabLabaRugi } from './anggaran-tahunan/TabLabaRugi';
import { TabCapex } from './anggaran-tahunan/TabCapex';
import { TabBiaya } from './anggaran-tahunan/TabBiaya';
import { TabPendapatan } from './anggaran-tahunan/TabPendapatan';
import { TabKasTahunan } from './anggaran-tahunan/TabKasTahunan';

const RAGAM_STATUS: Record<StatusTampilTahunan, RagamCip> = {
  draf: 'netral',
  menunggu_gaf: 'ingat',
  menunggu_dir: 'ingat',
  berlaku: 'ok',
  ditutup: 'gelap',
};

/** Urutan tab mockup: Laba Rugi lebih dulu (FR-14a). */
export const TAB_TAHUNAN: (ItemTab & { cerita: string })[] = [
  { kunci: 'lr', label: 'Laba Rugi', cerita: 'US-23' },
  { kunci: 'kasy', label: 'Kas Tahunan', cerita: 'US-35' },
  { kunci: 'pend', label: 'Pendapatan', cerita: 'US-20' },
  { kunci: 'hpp', label: 'HPP', cerita: 'US-21' },
  { kunci: 'opex', label: 'Beban Operasional', cerita: 'US-21' },
  { kunci: 'lain', label: 'Lain-lain', cerita: 'US-21' },
  { kunci: 'capex', label: 'CAPEX', cerita: 'US-22' },
];

export interface PropIsiTab {
  year: number;
  dok: RingkasanAnggaranTahunan;
  pindahTab?: (kunci: string) => void;
}

/** Tab yang sudah dibangun; tab lain diisi cerita berikutnya. */
export const ISI_TAB: Partial<Record<string, (p: PropIsiTab) => ReactNode>> = {
  lr: (p) => <TabLabaRugi {...p} />,
  kasy: (p) => <TabKasTahunan {...p} />,
  pend: (p) => <TabPendapatan {...p} />,
  hpp: (p) => <TabBiaya {...p} bagian="hpp" />,
  opex: (p) => <TabBiaya {...p} bagian="opex" />,
  lain: (p) => <TabBiaya {...p} bagian="lain" />,
  capex: (p) => <TabCapex {...p} />,
};

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Dokumen gagal dimuat.';
}

export function HalamanAnggaranTahunan() {
  const saya = usePenggunaMasuk();
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const { year } = useTahunTerpilih();
  const { data: dok, error } = useQuery({
    queryKey: ['anggaran-tahunan', year],
    queryFn: () => ambilAnggaranTahunan(year!),
    enabled: year !== null,
  });
  const [tab, setTab] = useState('lr');
  const presentasi = useModePresentasi();

  if (tahun && year === null) {
    return (
      <IsiHalaman>
        <Catatan>Belum ada tahun anggaran. Buat lebih dulu di layar Tahun Anggaran.</Catatan>
      </IsiHalaman>
    );
  }

  const status = dok?.statusTampil;
  const terkunci = status === 'menunggu_gaf' || status === 'menunggu_dir';
  const tabAktif = TAB_TAHUNAN.find((t) => t.kunci === tab)!;
  const Isi = ISI_TAB[tab];

  let catatan: ReactNode = null;
  if (status === 'ditutup') {
    catatan = (
      <Catatan ragam="ingat">
        <b>Ditutup dan terkunci.</b> Anggaran tahunan {year} dan perbandingan realisasinya final.
        Hanya <b>Direktur</b> yang dapat membuka kembali bila diperlukan (K-24).
      </Catatan>
    );
  } else if (terkunci) {
    catatan = (
      <Catatan ragam="ingat">
        <b>Tabel terkunci — menunggu keputusan.</b> Dokumen berstatus{' '}
        <b>{NAMA_STATUS_TAMPIL[status]}</b>; selama diajukan, nilai anggaran tidak dapat disunting
        (BR-02). Pengisian terbuka kembali bila dokumen disetujui atau dikembalikan ke penyusun.
      </Catatan>
    );
  } else if (status === 'berlaku') {
    catatan = (
      <Catatan ragam="ok">
        <b>Berlaku — anggaran tahunan tetap dapat diubah.</b> Sama seperti anggaran kas (K-24):
        Asisten Manajer Finance masih dapat menyesuaikan nilai, dan setiap perubahan tercatat di Log
        Audit. Dokumen terkunci setelah <b>Ditutup</b> oleh GAF Manajer atau Direktur.
      </Catatan>
    );
  } else if (dok?.hak.isi && tab !== 'lr' && tab !== 'kasy') {
    catatan = (
      <Catatan ragam="ok">
        <b>Pengisian anggaran.</b> Ketik nilai langsung pada sel bulan Januari–Desember; subtotal,
        total tahun, dan tab Laba Rugi dihitung otomatis. Nilai awal juga dapat diambil lewat{' '}
        <b>Salin dari tahun lalu</b>, lalu disesuaikan per sel.
      </Catatan>
    );
  }

  const staf = dok && dok.cakupan !== 'all' && dok.hak.isi;
  // US-25: hanya penyusun utama yang menyalin nilai awal (API-16).
  const bolehSalin = !!dok?.hak.isi && penyusunUtama(saya.peran as KodePeran[], saya.super);

  const isiTab =
    Isi && year !== null && dok ? (
      Isi({ year, dok, pindahTab: setTab })
    ) : (
      <Catatan>
        Tab <b>{tabAktif.label}</b> belum dibangun. Dijadwalkan pada <b>{tabAktif.cerita}</b>.
      </Catatan>
    );

  // US-26 — mockup `.fsmode`: bilah judul, versi, status, pemindah tab, dan tombol keluar.
  if (presentasi.aktif && dok) {
    return (
      <div className="mode-presentasi" role="region" aria-label="Mode presentasi">
        <div className="mb-2.5 flex flex-wrap items-center gap-3 border-b border-garis pb-2.5">
          <b>
            Anggaran Tahunan {year} — {tabAktif.label}
          </b>
          <Cip ragam="merek">Versi {dok.version}</Cip>
          <Cip ragam={RAGAM_STATUS[dok.statusTampil]}>{NAMA_STATUS_TAMPIL[dok.statusTampil]}</Cip>
          <span className="text-xs text-redup">Rupiah juta</span>
          <span className="flex-1" />
          <Tab className="mb-0 border-b-0" item={TAB_TAHUNAN} aktif={tab} onPilih={setTab} />
          <Tombol onClick={presentasi.keluar}>✕ Keluar (Esc)</Tombol>
        </div>
        {isiTab}
      </div>
    );
  }

  return (
    <IsiHalaman>
      <KepalaLayar
        judul={`Anggaran Tahunan ${year ?? ''}`}
        keterangan="Basis akrual. Struktur mengikuti laporan laba rugi (IS Rp) ditambah CAPEX. Angka dalam jutaan Rupiah."
        kode={['FR-06…FR-14', 'FR-14a', 'BR-01', 'BR-02', 'BR-03', 'K-06', 'K-09', 'K-10']}
        aksi={
          dok ? (
            <div className="flex flex-wrap gap-2">
              <Tombol onClick={presentasi.masuk}>⛶ Mode presentasi</Tombol>
              {bolehSalin && year !== null ? <TombolSalin year={year} dok={dok} /> : null}
              {dok.hak.isi && year !== null ? <TombolImporExcel year={year} /> : null}
              {year !== null ? <TombolEkspor year={year} /> : null}
              {year !== null ? <TombolTransisi year={year} dok={dok} /> : null}
            </div>
          ) : null
        }
      />
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      {dok ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Cip ragam="merek">Versi {dok.version}</Cip>
          <Cip ragam={RAGAM_STATUS[dok.statusTampil]}>{NAMA_STATUS_TAMPIL[dok.statusTampil]}</Cip>
          <span className="text-xs text-redup">
            Alur: Asisten Manajer Finance → GAF Manajer → Direktur (berurutan)
          </span>
        </div>
      ) : null}

      <div className="grid gap-2">
        {/* US-29 — mockup Kotak Persetujuan `detail`: alasan penolakan terakhir (BR-07). */}
        {dok?.catatanTolak ? (
          <Catatan ragam="bahaya">
            <b>Catatan penolakan sebelumnya:</b> {dok.catatanTolak}
          </Catatan>
        ) : null}
        {/* US-32 — alasan pembukaan kembali terakhir selama dokumen berlaku lagi (K-24). */}
        {dok?.status === 'berlaku' && dok.catatanBukaKembali ? (
          <Catatan>
            <b>Dibuka kembali:</b> {dok.catatanBukaKembali}
          </Catatan>
        ) : null}
        {catatan}
        {staf ? (
          <Catatan>
            Anda hanya dapat mengisi akun <b>{dok.cakupan === 'medan' ? 'Medan' : 'Jakarta'}</b>{' '}
            (K-15). Baris lain terkunci.
          </Catatan>
        ) : null}
      </div>

      <Tab className="mt-3.5" item={TAB_TAHUNAN} aktif={tab} onPilih={setTab} />

      {isiTab}
    </IsiHalaman>
  );
}

/**
 * Mode presentasi (US-26): layar penuh peramban bila tersedia; keluar dengan Esc, tombol
 * Keluar, atau saat peramban meninggalkan layar penuh (Esc bawaan peramban).
 */
export function useModePresentasi() {
  const [aktif, setAktif] = useState(false);
  const layarPenuh = useRef(false);

  const keluar = useCallback(() => {
    setAktif(false);
    if (layarPenuh.current && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
    layarPenuh.current = false;
  }, []);

  const masuk = useCallback(() => {
    setAktif(true);
    const akar = document.documentElement;
    if (akar.requestFullscreen) {
      akar
        .requestFullscreen()
        .then(() => {
          layarPenuh.current = true;
        })
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (!aktif) return;
    const tombol = (e: KeyboardEvent) => {
      if (e.key === 'Escape') keluar();
    };
    const berubah = () => {
      if (layarPenuh.current && !document.fullscreenElement) keluar();
    };
    document.addEventListener('keydown', tombol);
    document.addEventListener('fullscreenchange', berubah);
    return () => {
      document.removeEventListener('keydown', tombol);
      document.removeEventListener('fullscreenchange', berubah);
    };
  }, [aktif, keluar]);

  return { aktif, masuk, keluar };
}
