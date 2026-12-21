/**
 * Layar Proyek & Kategori Penjualan (US-15, FR-03, FR-04, K-07, K-09, K-16, K-26) —
 * mengikuti `P.proyek` pada mockup v1.0: catatan Leads/Committed Work, tabel proyek
 * (Kode · Proyek · Mulai · Produk di Jurnal · Akun · Nilai proyek · Kategori), dan
 * modal "Tambah proyek".
 *
 * US-16 (FR-04a): kolom nilai proyek; US-89 (Sprint 14): ringkasan per kategori hanya
 * jumlah proyek dan nilai proyek, di atas Target Penjualan dan blok pencapaian bertingkat. Mockup tidak punya isian nilai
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
  formatPersen,
  hitungMargin,
  jumlahkanMarginRealisasi,
  JENIS_PROYEK,
  bersihkanBagianKode,
  isianRupiah,
  rupiahDariIsian,
  susunKodeProyek,
  type KategoriPendapatan,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilAkun,
  ambilJenisProyek,
  ambilProyek,
  ambilTahunAnggaran,
  isiHppProyek,
  isiNilaiProyek,
  petakanJenisProyek,
  tambahProyek,
  ubahKategoriProyek,
  type MarginRealisasi,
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
import { BlokPencapaian } from './BlokPencapaian';
import { DialogHppProyek } from './proyek/DialogHppProyek';
import { RencanaProyek, type BarisHppIsian } from './proyek/RencanaProyek';
import { akunHppBolehProyek, isianKeBulan, kosong } from './proyek/isian';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

interface IsianProyek {
  /** US-97 — bagian kode proyek; kode disusun otomatis dan ditampilkan hanya-baca. */
  client: string;
  projectType: string;
  tahun: string;
  name: string;
  category: KategoriPendapatan;
  revenueAccountId: string;
  jurnalProductName: string;
  /** US-89 — dua belas isian bulan; kosong semua = nilai 0. */
  bulan: string[];
  /** US-93 — satu baris per akun HPP; kosong = HPP proyek 0. */
  hpp: BarisHppIsian[];
}

/** US-95 — dua sel margin (Rp dan %); "—" bila pembagi nol atau HPP belum diisi (RUL-36). */
function SelMargin({
  margin,
}: {
  margin: { margin: string; persen: number | null; hppBelumDiisi: boolean };
}) {
  if (margin.hppBelumDiisi) {
    return (
      <>
        <td className="text-right tabular-nums">—</td>
        <td className="text-right tabular-nums">—</td>
      </>
    );
  }
  return (
    <>
      <td className={`text-right tabular-nums ${Number(margin.margin) < 0 ? 'text-bahaya' : ''}`}>
        {rp(margin.margin)}
      </td>
      <td className="text-right tabular-nums">
        {margin.persen === null ? '—' : formatPersen(margin.persen)}
      </td>
    </>
  );
}

/** US-99 — empat sel realisasi: invoice bertag, HPP realisasi, margin (Rp) dan (%); RUL-38. */
export function SelMarginRealisasi({ r }: { r: MarginRealisasi }) {
  if (!r.adaTransaksi) {
    return (
      <td colSpan={4} className="text-center text-redup">
        belum ada transaksi bertag
      </td>
    );
  }
  return (
    <>
      <td className="text-right tabular-nums">{rp(r.invoiceTanpaPpn)}</td>
      <td className="text-right tabular-nums">{rp(r.hppRealisasi)}</td>
      <td
        className={`text-right tabular-nums ${r.margin !== null && Number(r.margin) < 0 ? 'text-bahaya' : ''}`}
      >
        {r.margin === null ? '—' : rp(r.margin)}
      </td>
      <td className="text-right tabular-nums">
        {r.persen === null ? '—' : formatPersen(r.persen)}
      </td>
    </>
  );
}

const BULAN_KOSONG = () => Array.from({ length: 12 }, () => '');

function GridBulan({ bulan, ubah }: { bulan: string[]; ubah: (b: string[]) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {BULAN_PANJANG.map((b, i) => (
        <Bidang key={b} label={b}>
          {(prop) => (
            <Isian
              {...prop}
              inputMode="decimal"
              value={bulan[i]}
              onChange={(e) => {
                const v = e.currentTarget.value;
                const baru = bulan.slice();
                baru[i] = v;
                ubah(baru);
              }}
            />
          )}
        </Bidang>
      ))}
    </div>
  );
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

  const { data: petaJenis } = useQuery({ queryKey: ['jenis-proyek'], queryFn: ambilJenisProyek });
  const { data: akunCogs } = useQuery({
    queryKey: ['akun', 'hpp'],
    queryFn: () => ambilAkun({ section: 'hpp' }),
  });
  const akunHpp = akunHppBolehProyek(akunCogs?.akun ?? []);

  const tahunIni = data?.tahun ?? tahun?.aktif ?? null;
  const statusTahun = tahun?.daftar.find((t) => t.year === tahunIni)?.status;
  // Mockup `annualLocked`: dapat diubah hanya saat dokumen draf atau berlaku (K-24).
  const terkunci = statusTahun === 'diajukan' || statusTahun === 'ditutup';
  const bolehUbah =
    bolehKemampuan(saya.peran as KodePeran[], saya.super, 'kelola_master') && !terkunci;
  // US-86: nilai proyek dapat diubah Asisten Manajer Finance, GAF Manajer, dan Direktur.
  const bolehNilai =
    bolehKemampuan(saya.peran as KodePeran[], saya.super, 'ubah_nilai_proyek') && !terkunci;

  // US-93: HPP proyek mengikuti hak yang sama dengan nilai proyek (K1).
  const bolehHpp =
    bolehKemampuan(saya.peran as KodePeran[], saya.super, 'ubah_hpp_proyek') && !terkunci;
  const [dialogHpp, setDialogHpp] = useState<RingkasanProyek | null>(null);
  const [galatHpp, setGalatHpp] = useState<string | null>(null);
  const [isian, setIsian] = useState<IsianProyek | null>(null);
  const [nilaiProyek, setNilaiProyek] = useState<{ p: RingkasanProyek; bulan: string[] } | null>(
    null,
  );
  const [galatNilai, setGalatNilai] = useState<string | null>(null);
  const [galatIsian, setGalatIsian] = useState<string | null>(null);

  const segarkan = () => void klien.invalidateQueries({ queryKey: ['proyek'] });

  const mutasiTambah = useMutation({
    mutationFn: (v: {
      i: IsianProyek;
      bulan?: string[];
      hpp?: { accountId: string; bulan: string[] }[];
    }) => {
      const { bulan: _abaikan, hpp: _hpp, tahun, ...dasar } = v.i;
      return tambahProyek({
        ...dasar,
        tahun: Number(tahun),
        year: tahunIni ?? 0,
        ...(v.bulan ? { bulan: v.bulan } : {}),
        ...(v.hpp && v.hpp.length > 0 ? { hpp: v.hpp } : {}),
      });
    },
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

  const mutasiHpp = useMutation({
    mutationFn: (v: { id: string; baris: { accountId: string; bulan: string[] }[] }) =>
      isiHppProyek(v.id, tahunIni ?? 0, v.baris),
    onSuccess: (p) => {
      segarkan();
      void klien.invalidateQueries({ queryKey: ['baris-anggaran'] });
      setDialogHpp(null);
      setGalatHpp(null);
      tampilkan(`HPP proyek ${p.code} disimpan`);
    },
    onError: (e) => setGalatHpp(pesanGalat(e)),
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

  const akunJenis = (jenis: string) =>
    petaJenis?.jenis.find((j) => j.jenis === jenis)?.akun?.id ?? akun?.akun[0]?.id ?? '';

  const mutasiPeta = useMutation({
    mutationFn: (v: { jenis: string; akunId: string | null }) =>
      petakanJenisProyek(v.jenis, v.akunId),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['jenis-proyek'] });
      tampilkan('Pemetaan jenis proyek disimpan');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const bukaTambah = () =>
    setIsian({
      client: '',
      projectType: 'Autogate',
      tahun: String(tahunIni ?? ''),
      name: '',
      category: 'leads',
      revenueAccountId: akunJenis('Autogate'),
      jurnalProductName: '',
      bulan: BULAN_KOSONG(),
      hpp: [],
    });

  const proyek = data?.proyek ?? [];
  const ringkasan = data?.ringkasan ?? [];
  const jumlahNilai = ringkasan.reduce((s, r) => s + Number(r.nilaiProyek), 0);
  const jumlahHpp = ringkasan.reduce((s, r) => s + Number(r.hppProyek), 0);
  const marginRealisasiTotal = jumlahkanMarginRealisasi(ringkasan.map((r) => r.realisasi));
  const marginTotal = hitungMargin(jumlahNilai.toFixed(2), jumlahHpp.toFixed(2));
  const totalProyekNilai = proyek.reduce((s, p) => s + Number(p.nilai), 0);
  const totalProyekHpp = proyek.reduce((s, p) => s + Number(p.hppTotal), 0);
  const marginProyekTotal = hitungMargin(totalProyekNilai.toFixed(2), totalProyekHpp.toFixed(2));

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Proyek & Kategori Penjualan"
        keterangan="Di Jurnal, proyek dimasukkan sebagai produk dan dikelompokkan sebagai kategori produk. Empat kategori penjualan — Carry Over, Berkontrak, Committed Work, dan Leads — ditetapkan di sini per tahun anggaran. Memindahkan proyek antarkategori ikut memindahkan nilai proyeknya. Nilai proyek bukan target: target diisi Direktur di Anggaran Tahunan."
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

      {data?.pencapaian ? (
        <>
          <Catatan className="mb-3.5">
            <b>Nilai proyek bukan target.</b> Target Penjualan adalah satu nilai per tahun yang
            diisi Direktur di <a href="#/tahunan">Anggaran Tahunan</a>; nilai proyek di bawah ini
            menjadi dasar rencana penjualan bulanan (Leads tidak ikut rencana).
          </Catatan>
          <BlokPencapaian data={data.pencapaian} tahun={tahunIni} />
        </>
      ) : null}

      {ringkasan.length > 0 ? (
        <BungkusTabel className="mb-3.5 max-h-none">
          <Tabel aria-label="Ringkasan per kategori">
            <thead>
              <tr>
                <th>Kategori penjualan {tahunIni ?? ''}</th>
                <th className="text-right">Jumlah proyek</th>
                <th className="text-right">Nilai proyek</th>
                <th className="text-right">HPP proyek</th>
                <th className="text-right">Margin (Rp)</th>
                <th className="text-right">Margin (%)</th>
                <th className="text-right">Invoice bertag</th>
                <th className="text-right">HPP realisasi</th>
                <th className="text-right">Margin realisasi (Rp)</th>
                <th className="text-right">Margin realisasi (%)</th>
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
                    {NAMA_KATEGORI[r.category]}
                  </td>
                  <td className="text-right tabular-nums">{r.jumlahProyek}</td>
                  <td className="text-right tabular-nums">{rp(r.nilaiProyek)}</td>
                  <td className="text-right tabular-nums">
                    {r.jumlahProyek === 0 || r.margin.hppBelumDiisi ? '—' : rp(r.hppProyek)}
                  </td>
                  {r.jumlahProyek === 0 ? (
                    <>
                      <td className="text-right">—</td>
                      <td className="text-right">—</td>
                    </>
                  ) : r.margin.hppBelumDiisi ? (
                    <td colSpan={2} className="text-right text-redup">
                      HPP belum diisi
                    </td>
                  ) : (
                    <SelMargin margin={r.margin} />
                  )}
                  {r.jumlahProyek === 0 ? (
                    <td colSpan={4} className="text-center text-redup">
                      —
                    </td>
                  ) : (
                    <SelMarginRealisasi r={r.realisasi} />
                  )}
                </tr>
              ))}
              <tr className="jumlah">
                <td>Total nilai proyek {tahunIni ?? ''}</td>
                <td className="text-right tabular-nums">
                  {ringkasan.reduce((t, r) => t + r.jumlahProyek, 0)}
                </td>
                <td className="text-right tabular-nums">{rp(jumlahNilai)}</td>
                <td className="text-right tabular-nums">{jumlahHpp === 0 ? '—' : rp(jumlahHpp)}</td>
                <SelMargin margin={marginTotal} />
                <SelMarginRealisasi r={marginRealisasiTotal} />
              </tr>
            </tbody>
          </Tabel>
        </BungkusTabel>
      ) : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th className="min-w-[170px]">Kode proyek (tag Jurnal)</th>
              <th>Proyek</th>
              <th>Mulai</th>
              <th>Produk di Jurnal</th>
              <th>Akun</th>
              <th className="text-right">Nilai proyek {tahunIni ?? ''}</th>
              <th className="text-right">HPP proyek {tahunIni ?? ''}</th>
              <th className="text-right">Margin (Rp)</th>
              <th className="text-right">Margin (%)</th>
              <th className="text-right">Invoice bertag</th>
              <th className="text-right">HPP realisasi</th>
              <th className="text-right">Margin realisasi (Rp)</th>
              <th className="text-right">Margin realisasi (%)</th>
              <th>Kategori penjualan {tahunIni ?? ''}</th>
            </tr>
          </thead>
          <tbody>
            {proyek.length === 0 ? (
              <tr>
                <td colSpan={14}>Belum ada proyek pada tahun ini.</td>
              </tr>
            ) : (
              proyek.map((p) => (
                <tr key={p.id}>
                  <td className="break-all font-mono text-xs text-[#5b6c82]">{p.code}</td>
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
                        {rp(p.nilai)} <span aria-hidden>✎</span>
                      </TombolTautan>
                    ) : (
                      rp(p.nilai)
                    )}
                  </td>
                  <td className="text-right tabular-nums">
                    {bolehHpp ? (
                      <TombolTautan
                        aria-label={`HPP proyek ${p.code}`}
                        onClick={() => {
                          setGalatHpp(null);
                          setDialogHpp(p);
                        }}
                      >
                        {Number(p.hppTotal) > 0 ? rp(p.hppTotal) : 'HPP belum diisi'}{' '}
                        <span aria-hidden>✎</span>
                      </TombolTautan>
                    ) : Number(p.hppTotal) > 0 ? (
                      rp(p.hppTotal)
                    ) : (
                      <Cip ragam="ingat">HPP belum diisi</Cip>
                    )}
                  </td>
                  <SelMargin margin={p.margin} />
                  <SelMarginRealisasi r={p.realisasi} />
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
            {proyek.length > 0 ? (
              <tr className="jumlah">
                <td colSpan={5}>Total semua proyek {tahunIni ?? ''}</td>
                <td className="text-right tabular-nums">{rp(totalProyekNilai)}</td>
                <td className="text-right tabular-nums">
                  {totalProyekHpp === 0 ? '—' : rp(totalProyekHpp)}
                </td>
                <SelMargin margin={marginProyekTotal} />
                <SelMarginRealisasi r={marginRealisasiTotal} />
                <td />
              </tr>
            ) : null}
          </tbody>
        </Tabel>
      </BungkusTabel>
      <p className="mt-2 text-xs text-redup">
        Mengubah kategori memindahkan <b>nilai proyek</b> dari kategori lama ke kategori baru pada
        akun yang sama, bulan per bulan. Total nilai proyek tidak berubah. Nilai proyek bukan
        target; Target Penjualan diisi Direktur di Anggaran Tahunan. Margin = nilai proyek − HPP
        proyek (rencana, tanpa PPN). Margin realisasi = invoice tanpa PPN − biaya pada transaksi
        Jurnal yang diberi tag sama dengan kode proyek. Perubahan tercatat di Log Audit.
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
            <GridBulan
              bulan={nilaiProyek.bulan}
              ubah={(bulan) => setNilaiProyek({ ...nilaiProyek, bulan })}
            />
          </div>
        ) : null}
      </Modal>

      {bolehUbah ? (
        <section
          aria-label="Pemetaan jenis proyek ke akun penjualan"
          className="mt-4 rounded-kartu border border-garis bg-kartu p-3 shadow-kartu"
        >
          <h3 className="m-0 mb-1 text-sm font-bold">Jenis proyek → akun penjualan</h3>
          <p className="m-0 mb-2 text-xs text-redup">
            Jenis proyek menentukan akun penjualan proyek baru. Pemetaan ini konfigurasi dan dapat
            diubah Asisten Manajer Finance.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {JENIS_PROYEK.map((j) => (
              <Bidang key={j} label={j}>
                {(prop) => (
                  <Pilihan
                    {...prop}
                    value={petaJenis?.jenis.find((x) => x.jenis === j)?.akun?.id ?? ''}
                    disabled={mutasiPeta.isPending}
                    onChange={(e) => {
                      const v = e.currentTarget.value;
                      mutasiPeta.mutate({ jenis: j, akunId: v === '' ? null : v });
                    }}
                  >
                    <option value="">(belum diatur)</option>
                    {(akun?.akun ?? []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} {a.name}
                      </option>
                    ))}
                  </Pilihan>
                )}
              </Bidang>
            ))}
          </div>
        </section>
      ) : null}

      {dialogHpp ? (
        <DialogHppProyek
          key={dialogHpp.id}
          proyek={dialogHpp}
          tahun={tahunIni}
          akunHpp={akunHpp}
          galat={galatHpp}
          menyimpan={mutasiHpp.isPending}
          onTutup={() => setDialogHpp(null)}
          onGalat={setGalatHpp}
          onSimpan={(baris) => mutasiHpp.mutate({ id: dialogHpp.id, baris })}
        />
      ) : null}

      <Modal
        terbuka={isian !== null}
        judul="Tambah proyek"
        lebar="w-[min(1180px,96vw)]"
        onTutup={() => setIsian(null)}
        kaki={
          <>
            <Tombol onClick={() => setIsian(null)}>Batal</Tombol>
            <Tombol
              ragam="utama"
              disabled={mutasiTambah.isPending}
              onClick={() => {
                if (!isian) return;
                if (bersihkanBagianKode(isian.client) === '') {
                  setGalatIsian('Nama client wajib diisi');
                  return;
                }
                if (bersihkanBagianKode(isian.name) === '') {
                  setGalatIsian('Nama proyek wajib diisi');
                  return;
                }
                if (!/^\d{4}$/.test(isian.tahun.trim())) {
                  setGalatIsian('Tahun pada kode proyek harus empat angka');
                  return;
                }
                const nilaiKosong = kosong(isian.bulan);
                const bulan = nilaiKosong ? null : isianKeBulan(isian.bulan);
                if (!nilaiKosong && !bulan) {
                  setGalatIsian('Isi nilai (Rp) yang sah dan tidak negatif untuk setiap bulan');
                  return;
                }
                const hpp: { accountId: string; bulan: string[] }[] = [];
                for (const b of isian.hpp) {
                  if (kosong(b.bulan)) continue;
                  if (b.accountId === '') {
                    setGalatIsian('Pilih akun HPP untuk setiap baris HPP yang diisi');
                    return;
                  }
                  const nilaiHpp = isianKeBulan(b.bulan);
                  if (!nilaiHpp) {
                    setGalatIsian('Isi nilai (Rp) yang sah dan tidak negatif untuk setiap bulan');
                    return;
                  }
                  hpp.push({ accountId: b.accountId, bulan: nilaiHpp });
                }
                mutasiTambah.mutate({ i: isian, ...(bulan ? { bulan } : {}), hpp });
              }}
            >
              Simpan
            </Tombol>
          </>
        }
      >
        {isian ? (
          <div className="grid gap-3">
            {galatIsian ? <Catatan ragam="bahaya">{galatIsian}</Catatan> : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Bidang label="Nama client *">
                {(prop) => (
                  <Isian
                    {...prop}
                    placeholder="mis. JICT"
                    value={isian.client}
                    onChange={(e) => {
                      const client = e.currentTarget.value;
                      setIsian({ ...isian, client });
                    }}
                  />
                )}
              </Bidang>
              <Bidang label="Jenis proyek *">
                {(prop) => (
                  <Pilihan
                    {...prop}
                    value={isian.projectType}
                    onChange={(e) => {
                      const projectType = e.currentTarget.value;
                      setIsian({
                        ...isian,
                        projectType,
                        revenueAccountId: akunJenis(projectType),
                      });
                    }}
                  >
                    {JENIS_PROYEK.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </Pilihan>
                )}
              </Bidang>
              <Bidang label="Nama proyek *">
                {(prop) => (
                  <Isian
                    {...prop}
                    placeholder="mis. JAGS"
                    value={isian.name}
                    onChange={(e) => {
                      const name = e.currentTarget.value;
                      setIsian({ ...isian, name });
                    }}
                  />
                )}
              </Bidang>
              <Bidang label="Tahun">
                {(prop) => (
                  <Isian
                    {...prop}
                    inputMode="numeric"
                    value={isian.tahun}
                    onChange={(e) => {
                      const tahun = e.currentTarget.value;
                      setIsian({ ...isian, tahun });
                    }}
                  />
                )}
              </Bidang>
            </div>
            <Bidang label="Kode proyek (otomatis, tag Jurnal)">
              {(prop) => (
                <Isian
                  {...prop}
                  readOnly
                  className="bg-[#f3f6f5] font-mono text-xs"
                  value={susunKodeProyek({
                    client: isian.client,
                    jenis: isian.projectType,
                    nama: isian.name,
                    tahun: isian.tahun,
                  })}
                />
              )}
            </Bidang>
            <Catatan>
              Kode disusun dari <b>Client, Jenis proyek, Nama proyek, dan Tahun</b> menjadi{' '}
              <span className="font-mono">#Client_Jenis_Nama_Tahun</span> (mis.{' '}
              <span className="font-mono">#JICT_Maintenance_JAGS_2027</span>; tiap bagian digabung
              tanpa spasi dan tanda baca), mengikuti pola tag yang sudah dipakai Halotec di Jurnal,
              dan dipakai sebagai <b>tag transaksi di Mekari Jurnal</b>. Invoice dan biaya proyek
              yang diberi tag ini dapat dipisahkan per proyek dan ditarik kembali ke HiBudget. Kode
              harus unik dan tidak diubah setelah dipakai di Jurnal.
            </Catatan>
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
            {bolehNilai || bolehHpp ? (
              <fieldset className="grid gap-2">
                <legend className="text-sm font-semibold">
                  Rencana proyek per bulan {tahunIni ?? ''}{' '}
                  <span className="font-normal text-xs">— opsional, Rp tanpa PPN</span>
                </legend>
                <p className="text-xs text-redup">
                  Kosong = proyek bernilai 0 dan dapat diisi kemudian. Nilai proyek menjadi rencana
                  penjualan Laba Rugi dan Anggaran Kas (kecuali Leads). Satu proyek boleh memakai{' '}
                  <b>beberapa akun HPP</b> — tambahkan satu baris per akun.
                </p>
                <RencanaProyek
                  nilai={isian.bulan}
                  onNilai={(bulan) => setIsian({ ...isian, bulan })}
                  hpp={isian.hpp}
                  onHpp={(hpp) => setIsian({ ...isian, hpp })}
                  akunHpp={akunHpp}
                  bolehNilai={bolehNilai}
                  bolehHpp={bolehHpp}
                />
              </fieldset>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </IsiHalaman>
  );
}
