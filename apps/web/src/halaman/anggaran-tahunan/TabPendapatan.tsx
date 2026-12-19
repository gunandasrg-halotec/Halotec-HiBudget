/**
 * Tab Target Penjualan (US-87, Sprint 14; sebelumnya "Pendapatan" US-20, FR-08, K-09).
 *
 * - Kartu **Target Penjualan {tahun}**: satu nilai dari Direktur, tanpa PPN (K-53). Tombol ubah
 *   hanya untuk Direktur dan terkunci saat dokumen diajukan atau ditutup (US-85).
 * - Rincian **rencana penjualan** per kategori lalu per proyek, per bulan dan total, hanya-baca,
 *   dapat dibuka dan dilipat (awal terlipat). Rencana adalah proyeksi nilai proyek (US-86);
 *   nilainya diubah di Proyek & Kategori. Leads tidak masuk rencana (keputusan 16).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BULAN_PENDEK,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  WARNA_KATEGORI,
  bolehKemampuan,
  isianRupiah,
  rupiahDariIsian,
  type KategoriPendapatan,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilProyek,
  ubahTargetPenjualan,
  type RingkasanAnggaranTahunan,
  type RingkasanProyek,
} from '../../api';
import {
  Baris,
  Bidang,
  BungkusTabel,
  Catatan,
  Isian,
  Modal,
  Tabel,
  Tombol,
  useToast,
} from '../../komponen';
import { usePenggunaMasuk } from '../../tataletak/sesi';
import { BlokPencapaian } from '../BlokPencapaian';
import { SelBulan, jumlahkan, rp } from './sel';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

function TandaKategori({ k }: { k: KategoriPendapatan }) {
  return (
    <i
      aria-hidden
      className="mr-1.5 inline-block size-2 rounded-[2px]"
      style={{ background: WARNA_KATEGORI[k] }}
    />
  );
}

export function KepalaBulan() {
  return (
    <thead>
      <tr>
        <th className="lekat1">Kode</th>
        <th className="lekat2">Akun</th>
        {BULAN_PENDEK.map((b) => (
          <th key={b} className="angka">
            {b}
          </th>
        ))}
        <th className="angka">Total</th>
      </tr>
    </thead>
  );
}

export function TabPendapatan({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const saya = usePenggunaMasuk();
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data, error } = useQuery({
    queryKey: ['proyek', year],
    queryFn: () => ambilProyek(year),
  });
  const peran = saya.peran as KodePeran[];
  const bolehNilai = bolehKemampuan(peran, saya.super, 'ubah_nilai_proyek');
  const terkunci = dok.status === 'diajukan' || dok.status === 'ditutup';
  const target = dok.targetPenjualan ?? null;

  const [ubahTarget, setUbahTarget] = useState<string | null>(null);
  const [galatTarget, setGalatTarget] = useState<string | null>(null);
  const [terbuka, setTerbuka] = useState(false);

  const mutasi = useMutation({
    mutationFn: (nilai: string | null) => ubahTargetPenjualan(year, nilai),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['anggaran-tahunan'] });
      setUbahTarget(null);
      setGalatTarget(null);
      tampilkan('Target Penjualan disimpan');
    },
    onError: (e) => setGalatTarget(pesanGalat(e)),
  });

  const simpanTarget = () => {
    if (ubahTarget === null) return;
    if (ubahTarget.trim() === '') {
      mutasi.mutate(null);
      return;
    }
    const nilai = rupiahDariIsian(ubahTarget);
    if (nilai === null || nilai.startsWith('-')) {
      setGalatTarget('Isi Target Penjualan dengan Rupiah yang sah dan tidak negatif.');
      return;
    }
    mutasi.mutate(nilai);
  };

  const proyek = data?.proyek ?? [];
  const perKategori = (k: KategoriPendapatan): RingkasanProyek[] =>
    proyek.filter((p) => p.category === k);
  const rencana = jumlahkan(proyek.filter((p) => p.category !== 'leads').map((p) => p.bulan));
  const totalRencana = rencana.reduce((s, v) => s + v, 0);

  return (
    <>
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <section
        aria-label={`Target Penjualan ${year}`}
        className="mb-3.5 flex flex-wrap items-center gap-4 rounded border border-garis bg-white p-3.5"
      >
        <div className="min-w-48">
          <div className="text-xs text-redup">Target Penjualan {year} · tanpa PPN</div>
          {target === null ? (
            <div className="text-lg font-semibold text-redup">Target belum diisi</div>
          ) : (
            <div className="text-lg font-semibold tabular-nums">{rp(target)}</div>
          )}
        </div>
        <div className="flex-1 text-xs text-redup">
          Satu nilai per tahun yang diisi Direktur; tidak dipecah per bulan atau kategori.{' '}
          {terkunci ? 'Terkunci selama dokumen diajukan atau ditutup. ' : ''}
          {!dok.hak.isiTarget && !terkunci ? 'Hanya Direktur yang dapat mengisi target. ' : ''}
        </div>
        {dok.hak.isiTarget ? (
          <Tombol
            ragam="utama"
            onClick={() => {
              setGalatTarget(null);
              setUbahTarget(target === null ? '' : isianRupiah(target));
            }}
          >
            {target === null ? 'Isi target' : 'Ubah target'}
          </Tombol>
        ) : null}
      </section>

      {data?.pencapaian ? <BlokPencapaian data={data.pencapaian} tahun={year} /> : null}

      <Catatan className="mb-3">
        Rencana penjualan bulanan diambil dari <b>nilai proyek</b> (Carry Over, Berkontrak, dan
        Committed Work); Leads tidak masuk rencana. Nilai proyek diubah di{' '}
        <a href="#/proyek">Proyek &amp; Kategori</a>
        {bolehNilai ? '' : ' (hanya Asisten Manajer Finance, GAF Manajer, dan Direktur)'}.
      </Catatan>

      <div className="mb-2 flex items-center gap-3">
        <Tombol
          ukuran="kecil"
          aria-expanded={terbuka}
          aria-controls="rincian-rencana-penjualan"
          onClick={() => setTerbuka((b) => !b)}
        >
          {terbuka ? '▾' : '▸'} Rincian rencana penjualan
        </Tombol>
        <span className="text-xs text-redup">
          Total rencana {year}: <b>{rp(totalRencana)}</b>
        </span>
      </div>

      {terbuka ? (
        <div id="rincian-rencana-penjualan">
          <BungkusTabel>
            <Tabel aria-label="Rencana penjualan per kategori dan proyek">
              <KepalaBulan />
              <tbody>
                {KATEGORI_PENDAPATAN.map((k) => {
                  const milik = perKategori(k);
                  return [
                    <Baris key={k} ragam="kelompok">
                      <td className="lekat1" />
                      <td className="lekat2">
                        <TandaKategori k={k} />
                        {NAMA_KATEGORI[k]}
                        {k === 'leads' ? ' — tidak masuk rencana' : ''}
                      </td>
                      <SelBulan bulan={jumlahkan(milik.map((p) => p.bulan))} />
                    </Baris>,
                    ...(milik.length === 0
                      ? [
                          <tr key={`${k}-kosong`}>
                            <td className="lekat1" />
                            <td className="lekat2 pl-6" colSpan={14}>
                              Belum ada proyek.{' '}
                              {bolehNilai ? <a href="#/proyek">+ Tambah proyek</a> : null}
                            </td>
                          </tr>,
                        ]
                      : milik.map((p) => (
                          <tr key={p.id}>
                            <td className="lekat1 font-mono">{p.code}</td>
                            <td className="lekat2 pl-6" title={p.akun.name}>
                              {p.name} <span className="text-xs text-redup">· {p.akun.code}</span>
                            </td>
                            <SelBulan bulan={p.bulan} />
                          </tr>
                        ))),
                  ];
                })}
                <Baris ragam="jumlah">
                  <td className="lekat1" />
                  <td className="lekat2">TOTAL RENCANA PENJUALAN</td>
                  <SelBulan bulan={rencana} />
                </Baris>
              </tbody>
            </Tabel>
          </BungkusTabel>
          {bolehNilai ? (
            <p className="mt-2 text-xs">
              <a href="#/proyek">Ubah nilai di Proyek &amp; Kategori</a>
            </p>
          ) : null}
        </div>
      ) : null}

      <Modal
        terbuka={ubahTarget !== null}
        judul={`Target Penjualan ${year} (Rp, tanpa PPN)`}
        onTutup={() => setUbahTarget(null)}
        kaki={
          <>
            <Tombol onClick={() => setUbahTarget(null)}>Batal</Tombol>
            <Tombol ragam="utama" disabled={mutasi.isPending} onClick={simpanTarget}>
              Simpan
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          {galatTarget ? <Catatan ragam="bahaya">{galatTarget}</Catatan> : null}
          <Bidang label="Target Penjualan">
            {(prop) => (
              <Isian
                {...prop}
                inputMode="decimal"
                value={ubahTarget ?? ''}
                onChange={(e) => setUbahTarget(e.currentTarget.value)}
              />
            )}
          </Bidang>
          <p className="m-0 text-xs text-redup">
            Kosongkan isian untuk mengembalikan ke &ldquo;Target belum diisi&rdquo;. Perubahan
            tercatat di Log Audit.
          </p>
        </div>
      </Modal>
    </>
  );
}
