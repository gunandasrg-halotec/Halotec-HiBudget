/**
 * Layar Proyek & Kategori Pendapatan (US-15, FR-03, FR-04, K-07, K-09, K-16, K-26) —
 * mengikuti `P.proyek` pada mockup v1.0: catatan Leads/Committed Work, tabel proyek
 * (Kode · Proyek · Mulai · Produk di Jurnal · Akun · Nilai anggaran · Kategori), dan
 * modal "Tambah proyek".
 *
 * Nilai anggaran proyek dan ringkasan per kategori datang bersama US-16 (FR-04a).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  bolehKemampuan,
  type KategoriPendapatan,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilAkun,
  ambilProyek,
  ambilTahunAnggaran,
  tambahProyek,
  ubahKategoriProyek,
} from '../api';
import {
  Bidang,
  BungkusTabel,
  Catatan,
  Cip,
  Isian,
  Modal,
  Pilihan,
  Tabel,
  Tombol,
  useToast,
} from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

interface IsianProyek {
  name: string;
  category: KategoriPendapatan;
  revenueAccountId: string;
  jurnalProductName: string;
}

export function HalamanProyek() {
  const saya = usePenggunaMasuk();
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data: tahun } = useQuery({ queryKey: ['tahun-anggaran'], queryFn: ambilTahunAnggaran });
  const { data, error } = useQuery({ queryKey: ['proyek'], queryFn: () => ambilProyek() });
  const { data: akun } = useQuery({
    queryKey: ['akun', 'pendapatan'],
    queryFn: () => ambilAkun({ section: 'pendapatan' }),
  });

  const tahunIni = data?.tahun ?? tahun?.aktif ?? null;
  const statusTahun = tahun?.daftar.find((t) => t.year === tahunIni)?.status;
  // Mockup `annualLocked`: dapat diubah hanya saat dokumen draf atau berlaku (K-24).
  const terkunci = statusTahun === 'diajukan' || statusTahun === 'ditutup';
  const bolehUbah =
    bolehKemampuan(saya.peran as KodePeran[], saya.super, 'kelola_master') && !terkunci;

  const [isian, setIsian] = useState<IsianProyek | null>(null);
  const [galatIsian, setGalatIsian] = useState<string | null>(null);

  const segarkan = () => void klien.invalidateQueries({ queryKey: ['proyek'] });

  const mutasiTambah = useMutation({
    mutationFn: (i: IsianProyek) => tambahProyek({ ...i, year: tahunIni ?? 0 }),
    onSuccess: (p) => {
      segarkan();
      setIsian(null);
      setGalatIsian(null);
      tampilkan(`Proyek ${p.code} ditambahkan`);
    },
    onError: (e) => setGalatIsian(pesanGalat(e)),
  });

  const mutasiKategori = useMutation({
    mutationFn: (v: { id: string; category: KategoriPendapatan }) =>
      ubahKategoriProyek(v.id, tahunIni ?? 0, v.category),
    onSuccess: (p) => {
      segarkan();
      tampilkan(`${p.code} dipindahkan ke ${NAMA_KATEGORI[p.category]}`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const bukaTambah = () =>
    setIsian({
      name: '',
      category: 'leads',
      revenueAccountId: akun?.akun[0]?.id ?? '',
      jurnalProductName: '',
    });

  const proyek = data?.proyek ?? [];

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Proyek & Kategori Pendapatan"
        keterangan="Di Jurnal, proyek dimasukkan sebagai produk dan dikelompokkan sebagai kategori produk. Empat kategori pendapatan — Carry Over, Berkontrak, Committed Work, dan Leads — ditetapkan di sini per tahun anggaran. Memindahkan proyek antarkategori ikut memindahkan nilai anggarannya."
        kode={['FR-03', 'FR-04', 'FR-04a', 'K-07', 'K-09', 'K-16', 'K-26']}
        aksi={
          bolehUbah ? (
            <Tombol ragam="utama" onClick={bukaTambah}>
              + Tambah proyek
            </Tombol>
          ) : null
        }
      />

      <Catatan className="mb-3.5">
        <b>Leads</b> adalah peluang yang masih dalam proses penjualan (tender, penawaran, prospek)
        dan yang peluang menangnya dinilai cukup tinggi; <b>Committed Work</b> adalah pekerjaan yang
        hampir pasti diperoleh meski belum berkontrak. Keduanya belum punya kontrak/invoice,
        sehingga <b>belum ditautkan</b> ke produk Jurnal. Setelah kontrak terbit: tautkan ke produk
        Jurnal dan pindahkan kategori ke Berkontrak (BR-10).{' '}
        {bolehUbah
          ? null
          : 'Perubahan kategori hanya oleh Asisten Manajer Finance saat anggaran masih draf.'}
      </Catatan>

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Proyek</th>
              <th>Mulai</th>
              <th>Produk di Jurnal</th>
              <th>Akun</th>
              <th className="text-right">Nilai anggaran {tahunIni ?? ''}</th>
              <th>Kategori pendapatan {tahunIni ?? ''}</th>
            </tr>
          </thead>
          <tbody>
            {proyek.length === 0 ? (
              <tr>
                <td colSpan={7}>Belum ada proyek pada tahun ini.</td>
              </tr>
            ) : (
              proyek.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs text-[#5b6c82]">{p.code}</td>
                  <td>{p.name}</td>
                  <td>{p.startYear}</td>
                  <td>
                    {p.jurnalProductName ? (
                      <Cip ragam="info">{p.jurnalProductName}</Cip>
                    ) : (
                      <Cip ragam="ingat">belum ada di Jurnal</Cip>
                    )}
                  </td>
                  <td className="font-mono text-xs text-[#5b6c82]" title={p.akun.name}>
                    {p.akun.code}
                  </td>
                  <td className="text-right">—</td>
                  <td>
                    <Pilihan
                      aria-label={`Kategori ${p.code}`}
                      value={p.category}
                      disabled={!bolehUbah || mutasiKategori.isPending}
                      onChange={(e) => {
                        const category = e.currentTarget.value as KategoriPendapatan;
                        mutasiKategori.mutate({ id: p.id, category });
                      }}
                    >
                      {KATEGORI_PENDAPATAN.map((k) => (
                        <option key={k} value={k}>
                          {NAMA_KATEGORI[k]}
                        </option>
                      ))}
                    </Pilihan>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Tabel>
      </BungkusTabel>
      <p className="mt-2 text-xs text-redup">
        Mengubah kategori memindahkan <b>nilai anggaran proyek</b> dari kategori lama ke kategori
        baru pada akun yang sama, bulan per bulan (K-26). Total anggaran pendapatan tidak berubah.
        Perubahan tercatat di Log Audit.
      </p>

      <Modal
        terbuka={isian !== null}
        judul="Tambah proyek"
        onTutup={() => setIsian(null)}
        kaki={
          <>
            <Tombol onClick={() => setIsian(null)}>Batal</Tombol>
            <Tombol
              ragam="utama"
              disabled={mutasiTambah.isPending}
              onClick={() => {
                if (!isian) return;
                if (isian.name.trim() === '') {
                  setGalatIsian('Nama proyek wajib diisi');
                  return;
                }
                mutasiTambah.mutate(isian);
              }}
            >
              Simpan
            </Tombol>
          </>
        }
      >
        {isian ? (
          <div className="grid gap-3">
            <Bidang label="Nama proyek" galat={galatIsian ?? undefined}>
              {(prop) => (
                <Isian
                  {...prop}
                  value={isian.name}
                  onChange={(e) => {
                    const name = e.currentTarget.value;
                    setIsian({ ...isian, name });
                  }}
                />
              )}
            </Bidang>
            <Bidang label={`Kategori pendapatan ${tahunIni ?? ''}`}>
              {(prop) => (
                <Pilihan
                  {...prop}
                  value={isian.category}
                  onChange={(e) => {
                    const category = e.currentTarget.value as KategoriPendapatan;
                    setIsian({ ...isian, category });
                  }}
                >
                  {KATEGORI_PENDAPATAN.map((k) => (
                    <option key={k} value={k}>
                      {NAMA_KATEGORI[k]}
                    </option>
                  ))}
                </Pilihan>
              )}
            </Bidang>
            <Bidang label="Akun pendapatan">
              {(prop) => (
                <Pilihan
                  {...prop}
                  value={isian.revenueAccountId}
                  onChange={(e) => {
                    const revenueAccountId = e.currentTarget.value;
                    setIsian({ ...isian, revenueAccountId });
                  }}
                >
                  {(akun?.akun ?? []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} {a.name}
                    </option>
                  ))}
                </Pilihan>
              )}
            </Bidang>
            <Bidang label="Produk di Jurnal (kosong bila belum ada)">
              {(prop) => (
                <Isian
                  {...prop}
                  placeholder="mis. Autogate Terminal K"
                  value={isian.jurnalProductName}
                  onChange={(e) => {
                    const jurnalProductName = e.currentTarget.value;
                    setIsian({ ...isian, jurnalProductName });
                  }}
                />
              )}
            </Bidang>
          </div>
        ) : null}
      </Modal>
    </IsiHalaman>
  );
}
