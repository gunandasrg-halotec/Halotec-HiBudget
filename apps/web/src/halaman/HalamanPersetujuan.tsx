/**
 * Kotak Persetujuan (US-33, FR-24…FR-27, BR-02, BR-07, SRS-S08) — mockup v1.0 `P.setuju`,
 * `detail(s)`, `doApprove`, `doReject`.
 *
 * Kiri: daftar dokumen; yang menunggu pengguna terpilih otomatis. Kanan: ringkasan, lini masa
 * tahap, riwayat keputusan (US-34), catatan penolakan sebelumnya, dan tombol Tolak…/Setujui bila dokumen menunggu
 * pengguna ini. Keputusan memakai API-17 (tahunan) dan API-25 (kas); API memeriksa ulang.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  NAMA_STATUS_KAS,
  NAMA_STATUS_TAMPIL,
  formatJuta,
  type ButirKotakPersetujuan,
  type StatusTampilKotak,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilLabaRugi,
  setujuiAnggaranKas,
  setujuiAnggaranTahunan,
  tolakAnggaranKas,
  tolakAnggaranTahunan,
} from '../api';
import {
  Bidang,
  Catatan,
  Cip,
  IsianPanjang,
  IsiKartu,
  Kartu,
  KepalaKartu,
  Kpi,
  Modal,
  Tombol,
  gabung,
  useToast,
  type RagamCip,
} from '../komponen';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { RiwayatPersetujuan } from './persetujuan/RiwayatPersetujuan';
import { KUNCI_KOTAK, useKotakPersetujuan } from '../tataletak/kotak';
import { KUNCI_LONCENG } from '../tataletak/Lonceng';
import { useRute } from '../tataletak/rute';
import { usePenggunaMasuk } from '../tataletak/sesi';

/** Warna cip status, sama dengan Anggaran Tahunan (`RAGAM_STATUS`) ditambah status kas. */
const RAGAM_STATUS: Record<StatusTampilKotak, RagamCip> = {
  draf: 'netral',
  menunggu_gaf: 'ingat',
  menunggu_dir: 'ingat',
  diajukan: 'ingat',
  berlaku: 'ok',
  disetujui: 'ok',
  ditutup: 'gelap',
};

const NAMA_STATUS: Record<StatusTampilKotak, string> = {
  ...NAMA_STATUS_KAS,
  ...NAMA_STATUS_TAMPIL,
};

export function CipStatusKotak({ status }: { status: StatusTampilKotak }) {
  return <Cip ragam={RAGAM_STATUS[status]}>{NAMA_STATUS[status]}</Cip>;
}

const kunci = (d: ButirKotakPersetujuan) => `${d.jenis}-${d.year}-${d.month ?? 0}`;

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

export function HalamanPersetujuan() {
  const { data, error, isPending } = useKotakPersetujuan();
  const [pilihan, setPilihan] = useState<string | null>(null);

  const daftar = data?.dokumen ?? [];
  // Mockup `P.setuju`: dokumen yang menunggu pengguna terpilih otomatis, selain itu yang pertama.
  const terpilih =
    daftar.find((d) => kunci(d) === pilihan) ?? daftar.find((d) => d.menungguSaya) ?? daftar[0];

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Kotak Persetujuan"
        keterangan="Dua alur: anggaran tahunan berjenjang (GAF Manajer → Direktur); anggaran kas paralel (GAF Manajer dan Direktur sekaligus)."
        kode={['FR-24…FR-29', 'BR-02', 'BR-07', 'K-04', 'K-12']}
      />
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(300px,1fr)_2fr]">
        <Kartu>
          <KepalaKartu judul="Dokumen" />
          <table className="w-full border-collapse">
            <tbody>
              {daftar.map((d) => {
                const aktif = terpilih !== undefined && kunci(d) === kunci(terpilih);
                return (
                  <tr
                    key={kunci(d)}
                    aria-selected={aktif}
                    onClick={() => setPilihan(kunci(d))}
                    className={gabung(
                      'cursor-pointer border-b border-garis2 last:border-b-0',
                      aktif ? 'bg-merek-muda' : 'hover:bg-latar',
                    )}
                  >
                    <td className="px-4 py-2.5">
                      <b>{d.judul}</b>
                      {d.menungguSaya ? (
                        <span className="ml-1.5 rounded-full bg-merek px-[7px] py-px text-[11px] font-bold whitespace-nowrap text-white">
                          menunggu Anda
                        </span>
                      ) : null}
                      <div className="text-xs text-redup">{d.alur}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <CipStatusKotak status={d.statusTampil} />
                    </td>
                  </tr>
                );
              })}
              {!isPending && daftar.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-center text-redup">Tidak ada dokumen.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </Kartu>

        <div>
          {terpilih ? (
            <Rincian key={kunci(terpilih)} d={terpilih} />
          ) : (
            <Kartu>
              <IsiKartu className="py-6 text-center text-redup">Pilih dokumen.</IsiKartu>
            </Kartu>
          )}
        </div>
      </div>
    </IsiHalaman>
  );
}

interface Tahap {
  judul: string;
  selesai: boolean;
  menunggu: boolean;
}

/** Tahap lini masa — teks dan urutan persis mockup `detail(s)`. */
function tahapDokumen(d: ButirKotakPersetujuan): Tahap[] {
  const diajukan = d.status !== 'draf';
  const gaf = d.persetujuan.gaf !== null;
  const dir = d.persetujuan.dir !== null;
  const pertama = {
    judul: 'Diajukan oleh Asisten Manajer Finance',
    selesai: diajukan,
    menunggu: false,
  };
  if (d.jenis === 'annual') {
    return [
      pertama,
      { judul: 'Tahap 1 — GAF Manajer', selesai: gaf, menunggu: d.statusTampil === 'menunggu_gaf' },
      {
        judul: 'Tahap 2 — Direktur (setelah tahap 1)',
        selesai: dir,
        menunggu: d.statusTampil === 'menunggu_dir',
      },
      {
        judul: 'Berlaku',
        selesai: d.status === 'berlaku' || d.status === 'ditutup',
        menunggu: false,
      },
    ];
  }
  const menunggu = d.status === 'diajukan';
  return [
    pertama,
    { judul: 'GAF Manajer (paralel)', selesai: gaf, menunggu: menunggu && !gaf },
    { judul: 'Direktur (paralel)', selesai: dir, menunggu: menunggu && !dir },
    {
      judul: 'Disetujui — bila keduanya menyetujui',
      selesai: d.status === 'disetujui' || d.status === 'ditutup',
      menunggu: false,
    },
  ];
}

function RingkasanTahunan({ year }: { year: number }) {
  const { data } = useQuery({ queryKey: ['laba-rugi', year], queryFn: () => ambilLabaRugi(year) });
  const juta = (rupiah: number) => (data ? formatJuta(rupiah / 1_000_000) : '—');
  const pendapatan = Number(data?.pendapatan.total.total ?? 0);
  const biaya = Number(data?.hpp.total.total ?? 0) + Number(data?.opex.total.total ?? 0);
  const laba = Number(data?.labaSebelumPajak.total ?? 0);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Kpi polos label="Pendapatan" nilai={juta(pendapatan)} />
      <Kpi polos label="HPP + Operasional" nilai={juta(biaya)} />
      <Kpi polos label="Laba sebelum pajak" nilai={juta(laba)} negatif={laba < 0} />
    </div>
  );
}

function Rincian({ d }: { d: ButirKotakPersetujuan }) {
  const pengguna = usePenggunaMasuk();
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { pergiKe } = useRute();
  const [tolakTerbuka, setTolakTerbuka] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [galatAlasan, setGalatAlasan] = useState<string | undefined>();

  const segarkan = () => {
    void klien.invalidateQueries({ queryKey: KUNCI_KOTAK });
    void klien.invalidateQueries({ queryKey: ['anggaran-tahunan'] });
    void klien.invalidateQueries({ queryKey: ['tahun-anggaran'] });
    void klien.invalidateQueries({ queryKey: KUNCI_LONCENG });
    void klien.invalidateQueries({ queryKey: ['riwayat-persetujuan'] });
  };

  const setujui = useMutation({
    mutationFn: async (): Promise<string> => {
      if (d.jenis === 'annual') {
        const baru = await setujuiAnggaranTahunan(d.year);
        return baru.status === 'berlaku'
          ? `Anggaran Tahunan ${d.year} Berlaku`
          : 'Disetujui — diteruskan ke Direktur';
      }
      const baru = await setujuiAnggaranKas(d.year, d.month ?? 0);
      return baru.status === 'disetujui'
        ? 'Kedua penyetuju sudah menyetujui — dokumen Disetujui'
        : 'Persetujuan Anda tercatat; menunggu penyetuju lain (paralel)';
    },
    onSuccess: (pesan) => {
      segarkan();
      tampilkan(pesan);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const tolak = useMutation({
    mutationFn: async (teks: string): Promise<void> => {
      if (d.jenis === 'annual') await tolakAnggaranTahunan(d.year, teks);
      else await tolakAnggaranKas(d.year, d.month ?? 0, teks);
    },
    onSuccess: () => {
      setTolakTerbuka(false);
      setAlasan('');
      segarkan();
      tampilkan('Dokumen dikembalikan ke penyusun');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const kirimTolak = () => {
    const teks = alasan.trim();
    if (!teks) {
      setGalatAlasan('Alasan wajib diisi');
      tampilkan('Alasan wajib diisi');
      return;
    }
    tolak.mutate(teks);
  };

  const penyetuju = pengguna.peran.includes('gaf') || pengguna.peran.includes('dir');
  const sibuk = setujui.isPending || tolak.isPending;

  return (
    <Kartu>
      {/* Mockup `.card>h3`: judul di kiri, cip status di kanan. */}
      <KepalaKartu judul={d.judul} aksi={<CipStatusKotak status={d.statusTampil} />} />
      <IsiKartu>
        {/* Mockup: Direktur melihat catatan ini selama tahap 1 berjalan (SRS-S08). */}
        {d.statusTampil === 'menunggu_gaf' && pengguna.peran.includes('dir') ? (
          <Catatan>Menunggu tahap 1 (GAF Manajer). Direktur dapat menyetujui setelahnya.</Catatan>
        ) : null}
        {d.jenis === 'annual' ? (
          <RingkasanTahunan year={d.year} />
        ) : (
          // Baris anggaran kas (US-42…US-46) belum ada; total belum dapat dihitung.
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi polos label="Total penerimaan" nilai="—" />
            <Kpi polos label="Total pengeluaran" nilai="—" />
            <Kpi polos label="Saldo akhir" nilai="—" />
          </div>
        )}

        <div className="mt-3.5 mb-1.5 font-bold">Riwayat &amp; tahap</div>
        <ul className="lini-masa" aria-label="Riwayat & tahap">
          {tahapDokumen(d).map((t) => (
            <li key={t.judul} className={t.selesai ? 'selesai' : t.menunggu ? 'menunggu' : ''}>
              <b>{t.judul}</b>
              <small>{t.selesai ? 'Selesai' : t.menunggu ? 'Menunggu keputusan' : 'Belum'}</small>
            </li>
          ))}
        </ul>

        {/* US-34 (FR-26): riwayat keputusan di bawah tahap — tambahan atas mockup `detail(s)`. */}
        <RiwayatPersetujuan jenis={d.jenis} id={d.id} />

        {d.catatanTolak ? (
          <Catatan ragam="bahaya">Catatan penolakan sebelumnya: {d.catatanTolak}</Catatan>
        ) : null}

        {/* Mockup `.acts`: tombol rata kanan. */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {d.jenis === 'annual' ? (
            <Tombol onClick={() => pergiKe('tahunan')}>Buka dokumen</Tombol>
          ) : (
            <Tombol disabled title="Layar Anggaran Kas Mingguan dibangun pada US-42">
              Buka dokumen
            </Tombol>
          )}
          {d.menungguSaya ? (
            <>
              <Tombol
                ragam="bahaya"
                disabled={sibuk}
                onClick={() => {
                  setGalatAlasan(undefined);
                  setTolakTerbuka(true);
                }}
              >
                Tolak…
              </Tombol>
              <Tombol ragam="ok" disabled={sibuk} onClick={() => setujui.mutate()}>
                Setujui
              </Tombol>
            </>
          ) : (
            <span className="text-xs text-redup">
              {d.status === 'draf'
                ? 'Belum diajukan.'
                : penyetuju
                  ? 'Tidak ada tindakan yang menunggu Anda.'
                  : ''}
            </span>
          )}
          {d.jenis === 'monthly_cash' ? (
            <span className="text-xs text-redup">
              Layar anggaran kas menyusul (US-42); keputusan dapat diambil di sini.
            </span>
          ) : null}
        </div>
      </IsiKartu>

      <Modal
        terbuka={tolakTerbuka}
        judul="Tolak dokumen"
        onTutup={() => setTolakTerbuka(false)}
        kaki={
          <>
            <Tombol onClick={() => setTolakTerbuka(false)}>Batal</Tombol>
            <Tombol ragam="utama" disabled={tolak.isPending} onClick={kirimTolak}>
              Tolak
            </Tombol>
          </>
        }
      >
        <Bidang label="Alasan penolakan (wajib — BR-07)" galat={galatAlasan}>
          {(prop) => (
            <IsianPanjang
              {...prop}
              rows={4}
              placeholder="Tulis alasan…"
              value={alasan}
              onChange={(e) => {
                const nilai = e.currentTarget.value;
                setAlasan(nilai);
                if (nilai.trim()) setGalatAlasan(undefined);
              }}
            />
          )}
        </Bidang>
      </Modal>
    </Kartu>
  );
}
