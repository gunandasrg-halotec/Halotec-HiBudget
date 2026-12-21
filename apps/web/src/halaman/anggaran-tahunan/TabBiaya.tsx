/**
 * Tab HPP, Beban Operasional, dan Lain-lain (US-21, FR-06, FR-14a, SRS-S05) — mockup
 * `costTab`: baris kepala bagian, baris kelompok (akun induk) dengan jumlah per bulan yang
 * dapat dibuka/ditutup, baris akun yang dapat diisi per bulan, dan baris TOTAL bagian.
 *
 * Hak per baris datang dari API (`bolehSunting`): staf hanya mengisi akun berlokasi sama
 * dengan cakupannya (K-15); baris lain tampil terkunci (`tr.lock`). Tombol "+ Tambah baris
 * akun" (US-24, FR-06a) memilih akun COA bagian ini yang belum dianggarkan.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BULAN_PENDEK, kurangiUang, penyusunUtama, type KodePeran } from '@hibudget/shared';
import {
  GalatApi,
  ambilAkun,
  ambilBarisAnggaran,
  tambahAkunAnggaran,
  ubahBarisAnggaran,
  type BarisTab,
  type RingkasanAnggaranTahunan,
  type TabAnggaran,
} from '../../api';
import {
  Baris,
  Bidang,
  BungkusTabel,
  Catatan,
  Cip,
  Modal,
  Pilihan,
  Tabel,
  Tombol,
  useToast,
} from '../../komponen';
import { usePenggunaMasuk } from '../../tataletak/sesi';
import { KepalaBulan } from './TabPendapatan';
import { SelBulan, SelIsian, jumlahkan, rp } from './sel';

export type BagianBiaya = Exclude<TabAnggaran['tab'], 'pendapatan'>;

/** Judul bagian dan baris total, mengikuti `SEC` mockup. */
export const BAGIAN_BIAYA: Record<BagianBiaya, { judul: string; total: string }> = {
  hpp: { judul: 'Harga Pokok Penjualan (5-00000)', total: 'TOTAL HARGA POKOK PENJUALAN' },
  opex: { judul: 'Beban Operasional (6-00000)', total: 'TOTAL BEBAN OPERASIONAL' },
  lain: { judul: 'Pendapatan & Beban Lain (8/9-00000)', total: 'TOTAL PENDAPATAN & BEBAN LAIN' },
};

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

/** Mengelompokkan baris menurut akun induk, urut kode. */
export function kelompokkan(baris: BarisTab[]): { induk: BarisTab['induk']; baris: BarisTab[] }[] {
  const peta = new Map<string, { induk: BarisTab['induk']; baris: BarisTab[] }>();
  for (const b of baris) {
    const g = peta.get(b.induk.code) ?? { induk: b.induk, baris: [] };
    g.baris.push(b);
    peta.set(b.induk.code, g);
  }
  return [...peta.values()].sort((a, b) => a.induk.code.localeCompare(b.induk.code));
}

/**
 * Nilai yang diisi dan ditampilkan pada baris: untuk tab HPP (`umum`) hanya **HPP umum** (manual);
 * proyeksi HPP proyek ditampilkan terpisah di atasnya dan tidak dapat diketik (US-94).
 */
const nilaiBaris = (b: BarisTab, umum: boolean): string[] =>
  umum ? b.bulan.map((v, i) => kurangiUang(v, b.bulanProyek?.[i] ?? '0.00')) : b.bulan;

export function TabBiaya({
  year,
  dok,
  bagian,
  umum = false,
}: {
  year: number;
  dok: RingkasanAnggaranTahunan;
  bagian: BagianBiaya;
  /** US-94 — tab HPP: tampilkan dan isi **HPP umum** saja. */
  umum?: boolean;
}) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const kunciKueri = ['baris-anggaran', year, bagian];
  const { data, error } = useQuery({
    queryKey: kunciKueri,
    queryFn: () => ambilBarisAnggaran(year, bagian),
  });
  const [tertutup, setTertutup] = useState<Set<string>>(new Set());
  const segarkan = () => void klien.invalidateQueries({ queryKey: kunciKueri });

  // US-24 (FR-06a): menambah akun COA yang belum dianggarkan; hanya penyusun utama (`okAdd`).
  const saya = usePenggunaMasuk();
  const bolehTambah = dok.hak.isi && penyusunUtama(saya.peran as KodePeran[], saya.super);
  const { data: belum } = useQuery({
    queryKey: ['akun', bagian, 'belum-dianggarkan'],
    queryFn: () => ambilAkun({ section: bagian, unbudgeted: true }),
    enabled: bolehTambah,
  });
  const calon = (belum?.akun ?? []).filter((a) => a.isActive);
  const [pilihAkun, setPilihAkun] = useState<string | null>(null);
  const mutasiTambah = useMutation({
    mutationFn: (id: string) => tambahAkunAnggaran(year, id),
    onSuccess: () => {
      segarkan();
      void klien.invalidateQueries({ queryKey: ['akun'] });
      setPilihAkun(null);
      tampilkan('Baris akun ditambahkan — isi nilainya per bulan');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  const bukaTambah = () => {
    if (calon.length === 0) {
      tampilkan(`Semua akun ${judulBagian(bagian)} di COA Jurnal sudah ada di anggaran`);
      return;
    }
    setPilihAkun(calon[0]!.id);
  };

  const mutasiSel = useMutation({
    mutationFn: (v: { b: BarisTab; month: number; amount: string }) =>
      ubahBarisAnggaran(year, [
        { accountId: v.b.accountId, category: null, month: v.month, amount: v.amount },
      ]),
    onSuccess: segarkan,
    onError: (e) => {
      segarkan();
      tampilkan(pesanGalat(e));
    },
  });

  const baris = data?.baris ?? [];
  const grup = kelompokkan(baris);
  const { judul: judulDasar, total: totalDasar } = BAGIAN_BIAYA[bagian];
  const judul = umum ? 'HPP umum — diisi manual per akun (5-00000)' : judulDasar;
  const total = umum ? 'TOTAL HPP UMUM' : totalDasar;

  const alihkan = (kode: string) => {
    const baru = new Set(tertutup);
    if (baru.has(kode)) baru.delete(kode);
    else baru.add(kode);
    setTertutup(baru);
  };

  return (
    <>
      {bolehTambah ? (
        <div className="baris-aksi mb-3 flex flex-wrap items-center gap-2">
          <Tombol ragam="utama" ukuran="kecil" onClick={bukaTambah}>
            + Tambah baris akun
          </Tombol>
          <span className="text-xs text-redup">
            {calon.length} akun di COA Jurnal belum dianggarkan. HiBudget tidak membuat akun baru:
            buat di Jurnal lalu sinkron.
          </span>
        </div>
      ) : null}
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}
      <BungkusTabel>
        <Tabel>
          <KepalaBulan />
          <tbody>
            <Baris ragam="bagian">
              <td className="lekat1" colSpan={2}>
                {judul}
              </td>
              <td colSpan={13} />
            </Baris>
            {grup.length === 0 ? (
              <tr>
                <td colSpan={15}>Belum ada akun pada bagian ini.</td>
              </tr>
            ) : null}
            {grup.map((g) => {
              const buka = !tertutup.has(g.induk.code);
              return [
                <Baris key={g.induk.code} ragam="kelompok">
                  <td className="lekat1 font-mono">{g.induk.code}</td>
                  <td className="lekat2">
                    <button
                      type="button"
                      aria-expanded={buka}
                      aria-label={`${buka ? 'Tutup' : 'Buka'} kelompok ${g.induk.name}`}
                      className="mr-1.5 inline-block w-3 cursor-pointer bg-transparent p-0 text-redup"
                      onClick={() => alihkan(g.induk.code)}
                    >
                      {buka ? '▾' : '▸'}
                    </button>
                    {g.induk.name}
                  </td>
                  <SelBulan bulan={jumlahkan(g.baris.map((b) => nilaiBaris(b, umum)))} />
                </Baris>,
                ...(buka
                  ? g.baris.map((b) => {
                      const boleh = dok.hak.isi && b.bolehSunting;
                      return (
                        <tr key={b.accountId} className={boleh ? undefined : 'kunci'}>
                          <td className="lekat1 font-mono text-xs">{b.code}</td>
                          <td className="lekat2 pl-5">
                            {b.name}{' '}
                            {b.location !== 'bersama' ? (
                              <Cip className="text-[10px]">
                                {b.location === 'medan' ? 'Medan' : 'Jakarta'}
                              </Cip>
                            ) : null}
                          </td>
                          {nilaiBaris(b, umum).map((v, i) => (
                            <SelIsian
                              key={i}
                              nilai={v}
                              boleh={boleh}
                              label={`${b.code} ${BULAN_PENDEK[i]}`}
                              onSimpan={(amount) => mutasiSel.mutate({ b, month: i + 1, amount })}
                            />
                          ))}
                          <td className="text-right tabular-nums">
                            <b>
                              {rp(
                                umum
                                  ? nilaiBaris(b, true).reduce((t, v) => t + Number(v), 0)
                                  : b.total,
                              )}
                            </b>
                          </td>
                        </tr>
                      );
                    })
                  : []),
              ];
            })}
            <Baris ragam="jumlah">
              <td className="lekat1" />
              <td className="lekat2">{total}</td>
              <SelBulan bulan={jumlahkan(baris.map((b) => nilaiBaris(b, umum)))} />
            </Baris>
          </tbody>
        </Tabel>
      </BungkusTabel>

      <Modal
        terbuka={pilihAkun !== null}
        judul={`Tambah baris akun — ${judulDasar}`}
        onTutup={() => setPilihAkun(null)}
        kaki={
          <>
            <Tombol onClick={() => setPilihAkun(null)}>Batal</Tombol>
            <Tombol
              ragam="utama"
              disabled={!pilihAkun || mutasiTambah.isPending}
              onClick={() => pilihAkun && mutasiTambah.mutate(pilihAkun)}
            >
              Tambah
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          <Bidang label="Akun dari Daftar Akun (COA) Jurnal">
            {(prop) => (
              <Pilihan
                {...prop}
                value={pilihAkun ?? ''}
                onChange={(e) => {
                  const id = e.currentTarget.value;
                  setPilihAkun(id);
                }}
              >
                {calon.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </Pilihan>
            )}
          </Bidang>
          <p className="m-0 text-xs text-redup">
            Baris anggaran selalu berupa akun yang sudah ada di Mekari Jurnal. HiBudget tidak
            membuat atau mengubah akun; bila akun yang Anda butuhkan belum ada, buat di Jurnal lalu
            jalankan <b>Sinkronisasi Jurnal</b>.
          </p>
        </div>
      </Modal>
    </>
  );
}

function judulBagian(b: BagianBiaya): string {
  return BAGIAN_BIAYA[b].judul.split(' (')[0]!;
}
