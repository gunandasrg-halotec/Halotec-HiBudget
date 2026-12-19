/**
 * Layar Proyek & Kategori Penjualan (US-15, FR-03, FR-04, K-07, K-09, K-16, K-26) —
 * mengikuti `P.proyek` pada mockup v1.0: catatan Leads/Committed Work, tabel proyek
 * (Kode · Proyek · Mulai · Produk di Jurnal · Akun · Nilai proyek · Kategori), dan
 * modal "Tambah proyek".
 *
 * US-16 (FR-04a): tabel ringkasan per kategori (nilai proyek terdaftar, belum dirinci per
 * proyek, anggaran kategori) dan kolom nilai proyek. Mockup tidak punya isian nilai
 * proyek; nilai diisi lewat modal "Nilai proyek" yang dibuka dari angka di kolom itu
 * (lihat DOCS/issues/2026-12-12_isian-nilai-anggaran-proyek.md).
 */
import { useTahunTerpilih } from '../tataletak/tahun-terpilih';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BULAN_PANJANG,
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
  ambilAkun,
  ambilProyek,
  ambilTahunAnggaran,
  isiNilaiProyek,
  tambahProyek,
  ubahKategoriProyek,
  type RingkasanProyek,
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
  TombolTautan,
  useToast,
} from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';
import { IsiHalaman, KepalaLayar } from './KepalaLayar';
import { rp } from './anggaran-tahunan/sel';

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
  const { year: tahunPilihan } = useTahunTerpilih();
  const { data, error } = useQuery({
    queryKey: ['proyek', tahunPilihan],
    queryFn: () => ambilProyek(tahunPilihan ?? undefined),
    enabled: tahunPilihan !== null,
  });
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
  // US-86: nilai proyek dapat diubah Asisten Manajer Finance, GAF Manajer, dan Direktur.
  const bolehNilai =
    bolehKemampuan(saya.peran as KodePeran[], saya.super, 'ubah_nilai_proyek') && !terkunci;

  const [isian, setIsian] = useState<IsianProyek | null>(null);
  const [nilaiProyek, setNilaiProyek] = useState<{ p: RingkasanProyek; bulan: string[] } | null>(
    null,
  );
  const [galatNilai, setGalatNilai] = useState<string | null>(null);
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
      void klien.invalidateQueries({ queryKey: ['baris-anggaran'] });
      tampilkan(
        Number(p.nilai) > 0
          ? `${p.name}: nilai proyek ${rp(p.nilai)} dipindahkan ke ${NAMA_KATEGORI[p.category].split(' (')[0]}`
          : `${p.code} dipindahkan ke ${NAMA_KATEGORI[p.category]}`,
      );
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const mutasiNilai = useMutation({
    mutationFn: (v: { id: string; bulan: string[] }) =>
      isiNilaiProyek(v.id, tahunIni ?? 0, v.bulan),
    onSuccess: (p) => {
      segarkan();
      setNilaiProyek(null);
      setGalatNilai(null);
      tampilkan(`Nilai proyek ${p.code} disimpan`);
    },
    onError: (e) => setGalatNilai(pesanGalat(e)),
  });

  const simpanNilai = () => {
    if (!nilaiProyek) return;
    // Bulan yang tidak disentuh dikirim apa adanya, agar pembulatan isian tidak mengubahnya.
    const asli = nilaiProyek.p.bulan;
    const bulan = nilaiProyek.bulan.map((v, i) =>
      v === isianRupiah(asli[i] ?? 0) ? (asli[i] ?? '0.00') : rupiahDariIsian(v),
    );
    if (bulan.some((v) => v === null || v.startsWith('-'))) {
      setGalatNilai('Isi nilai (Rp) yang sah dan tidak negatif untuk setiap bulan');
      return;
    }
    mutasiNilai.mutate({ id: nilaiProyek.p.id, bulan: bulan as string[] });
  };

  const bukaTambah = () =>
    setIsian({
      name: '',
      category: 'leads',
      revenueAccountId: akun?.akun[0]?.id ?? '',
      jurnalProductName: '',
    });

  const proyek = data?.proyek ?? [];
  const ringkasan = data?.ringkasan ?? [];
  const jumlah = (k: 'nilaiProyek' | 'belumDirinci' | 'anggaranKategori') =>
    ringkasan.reduce((s, r) => s + Number(r[k]), 0);

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Proyek & Kategori Penjualan"
        keterangan="Di Jurnal, proyek dimasukkan sebagai produk dan dikelompokkan sebagai kategori produk. Empat kategori penjualan — Carry Over, Berkontrak, Committed Work, dan Leads — ditetapkan di sini per tahun anggaran. Memindahkan proyek antarkategori ikut memindahkan nilai proyeknya."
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
        Jurnal dan pindahkan kategori ke Berkontrak.{' '}
        {bolehUbah
          ? null
          : 'Perubahan kategori hanya oleh Asisten Manajer Finance saat anggaran masih draf.'}
      </Catatan>

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      {ringkasan.length > 0 ? (
        <BungkusTabel className="mb-3.5 max-h-none">
          <Tabel aria-label="Ringkasan per kategori">
            <thead>
              <tr>
                <th>Kategori penjualan {tahunIni ?? ''}</th>
                <th className="text-right">Nilai proyek terdaftar</th>
                <th className="text-right">Belum dirinci per proyek</th>
                <th className="text-right">Anggaran kategori</th>
              </tr>
            </thead>
            <tbody>
              {ringkasan.map((r) => (
                <tr key={r.category}>
                  <td>
                    <i
                      aria-hidden
                      className="mr-2 inline-block size-2.5 rounded-[2px]"
                      style={{ background: WARNA_KATEGORI[r.category] }}
                    />
                    {NAMA_KATEGORI[r.category]}{' '}
                    <span className="text-xs text-redup">{r.jumlahProyek} proyek</span>
                  </td>
                  <td className="text-right tabular-nums">{rp(r.nilaiProyek)}</td>
                  <td className="text-right tabular-nums">{rp(r.belumDirinci)}</td>
                  <td className="text-right tabular-nums">
                    <b>{rp(r.anggaranKategori)}</b>
                  </td>
                </tr>
              ))}
              <tr className="jumlah">
                <td>TOTAL TARGET PENJUALAN {tahunIni ?? ''}</td>
                <td className="text-right tabular-nums">{rp(jumlah('nilaiProyek'))}</td>
                <td className="text-right tabular-nums">{rp(jumlah('belumDirinci'))}</td>
                <td className="text-right tabular-nums">
                  <b>{rp(jumlah('anggaranKategori'))}</b>
                </td>
              </tr>
            </tbody>
          </Tabel>
        </BungkusTabel>
      ) : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Proyek</th>
              <th>Mulai</th>
              <th>Produk di Jurnal</th>
              <th>Akun</th>
              <th className="text-right">Nilai proyek {tahunIni ?? ''}</th>
              <th>Kategori penjualan {tahunIni ?? ''}</th>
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
                  <td className="text-right tabular-nums">
                    {bolehNilai ? (
                      <TombolTautan
                        aria-label={`Nilai proyek ${p.code}`}
                        onClick={() => {
                          setGalatNilai(null);
                          setNilaiProyek({ p, bulan: p.bulan.map((v) => isianRupiah(v)) });
                        }}
                      >
                        {rp(p.nilai)}
                      </TombolTautan>
                    ) : (
                      rp(p.nilai)
                    )}
                  </td>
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
        Mengubah kategori memindahkan <b>nilai proyek</b> dari kategori lama ke kategori baru pada
        akun yang sama, bulan per bulan. Total nilai proyek tidak berubah. Perubahan tercatat di Log
        Audit.
      </p>

      <Modal
        terbuka={nilaiProyek !== null}
        judul={`Nilai proyek ${nilaiProyek?.p.code ?? ''} ${tahunIni ?? ''} (Rp)`}
        onTutup={() => setNilaiProyek(null)}
        kaki={
          <>
            <Tombol onClick={() => setNilaiProyek(null)}>Batal</Tombol>
            <Tombol ragam="utama" disabled={mutasiNilai.isPending} onClick={simpanNilai}>
              Simpan
            </Tombol>
          </>
        }
      >
        {nilaiProyek ? (
          <div className="grid gap-3">
            <p className="text-xs text-redup">
              {nilaiProyek.p.name} · akun {nilaiProyek.p.akun.code} ·{' '}
              {NAMA_KATEGORI[nilaiProyek.p.category]}. Nilai ini ikut berpindah bila kategori proyek
              diubah.
            </p>
            {galatNilai ? <Catatan ragam="bahaya">{galatNilai}</Catatan> : null}
            <div className="grid grid-cols-3 gap-2">
              {BULAN_PANJANG.map((b, i) => (
                <Bidang key={b} label={b}>
                  {(prop) => (
                    <Isian
                      {...prop}
                      inputMode="decimal"
                      value={nilaiProyek.bulan[i]}
                      onChange={(e) => {
                        const v = e.currentTarget.value;
                        const bulan = nilaiProyek.bulan.slice();
                        bulan[i] = v;
                        setNilaiProyek({ ...nilaiProyek, bulan });
                      }}
                    />
                  )}
                </Bidang>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>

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
            <Bidang label={`Kategori penjualan ${tahunIni ?? ''}`}>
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
            <Bidang label="Akun penjualan">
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
