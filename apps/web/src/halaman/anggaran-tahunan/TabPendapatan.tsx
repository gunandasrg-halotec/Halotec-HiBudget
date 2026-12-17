/**
 * Tab Pendapatan (US-20, FR-08, FR-06a, K-09) — mockup `revTab`: baris kelompok per akun
 * pendapatan (jumlah empat kategori), empat baris kategori yang dapat diisi per bulan,
 * total per kategori, dan TOTAL PENJUALAN. Tombol "+ Tambah akun penjualan" memilih akun
 * COA yang belum dianggarkan (BR-04).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BULAN_PENDEK,
  KATEGORI_PENDAPATAN,
  NAMA_KATEGORI,
  WARNA_KATEGORI,
  penyusunUtama,
  type KategoriPendapatan,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilAkun,
  ambilBarisAnggaran,
  tambahAkunAnggaran,
  ubahBarisAnggaran,
  type BarisTab,
  type RingkasanAnggaranTahunan,
} from '../../api';
import {
  Baris,
  Bidang,
  BungkusTabel,
  Catatan,
  Modal,
  Pilihan,
  Tabel,
  Tombol,
  useToast,
} from '../../komponen';
import { usePenggunaMasuk } from '../../tataletak/sesi';
import { SelBulan, SelIsian, jumlahkan, rp } from './sel';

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
  const kunciKueri = ['baris-anggaran', year, 'pendapatan'];
  const { data, error } = useQuery({
    queryKey: kunciKueri,
    queryFn: () => ambilBarisAnggaran(year, 'pendapatan'),
  });
  const bolehTambah = dok.hak.isi && penyusunUtama(saya.peran as KodePeran[], saya.super);
  const segarkan = () => {
    void klien.invalidateQueries({ queryKey: kunciKueri });
    void klien.invalidateQueries({ queryKey: ['akun'] });
  };

  const mutasiSel = useMutation({
    mutationFn: (v: { b: BarisTab; month: number; amount: string }) =>
      ubahBarisAnggaran(year, [
        { accountId: v.b.accountId, category: v.b.category, month: v.month, amount: v.amount },
      ]),
    onSuccess: segarkan,
    onError: (e) => {
      segarkan();
      tampilkan(pesanGalat(e));
    },
  });

  const [pilihAkun, setPilihAkun] = useState<string | null>(null);
  const { data: belum } = useQuery({
    queryKey: ['akun', 'pendapatan', 'belum-dianggarkan'],
    queryFn: () => ambilAkun({ section: 'pendapatan', unbudgeted: true }),
    enabled: pilihAkun !== null,
  });
  const calon = (belum?.akun ?? []).filter((a) => a.isActive);
  const mutasiTambah = useMutation({
    mutationFn: (id: string) => tambahAkunAnggaran(year, id),
    onSuccess: (b) => {
      segarkan();
      setPilihAkun(null);
      tampilkan(`Akun ${b[0]?.code ?? ''} ditambahkan`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const baris = data?.baris ?? [];
  const akun = [...new Map(baris.map((b) => [b.accountId, b])).values()];
  const perKategori = KATEGORI_PENDAPATAN.map((k) =>
    jumlahkan(baris.filter((b) => b.category === k).map((b) => b.bulan)),
  );
  const semua = jumlahkan(baris.map((b) => b.bulan));
  const bolehIsi = dok.hak.isi && baris.some((b) => b.bolehSunting);

  return (
    <>
      {bolehTambah ? (
        <div className="baris-aksi mb-3 flex flex-wrap items-center gap-2">
          <Tombol ragam="utama" ukuran="kecil" onClick={() => setPilihAkun('')}>
            + Tambah akun penjualan
          </Tombol>
          <span className="text-xs text-redup">
            Baris = akun penjualan dari COA Jurnal. Akun baru dibuat di Jurnal, lalu ditarik ke
            sini.
          </span>
        </div>
      ) : null}
      <Catatan className="mb-3">
        Target penjualan diisi per <b>kategori × akun</b>, tanpa rincian per proyek. Kategori setiap
        proyek ditetapkan di <a href="#/proyek">Proyek &amp; Kategori</a>. Target Penjualan{' '}
        <b>tanpa PPN</b>; serapan dihitung dari penjualan tanpa PPN.{' '}
        {bolehIsi ? null : 'Hanya Asisten Manajer Finance yang dapat mengisi penjualan.'}
      </Catatan>
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <BungkusTabel>
        <Tabel>
          <KepalaBulan />
          <tbody>
            {akun.length === 0 ? (
              <tr>
                <td colSpan={15}>
                  Belum ada akun penjualan pada anggaran ini.
                  {bolehTambah ? ' Tambahkan lewat tombol di atas.' : ''}
                </td>
              </tr>
            ) : null}
            {akun.map((a) => {
              const milik = baris.filter((b) => b.accountId === a.accountId);
              return [
                <Baris key={a.accountId} ragam="kelompok">
                  <td className="lekat1 font-mono">{a.code}</td>
                  <td className="lekat2">{a.name}</td>
                  <SelBulan bulan={jumlahkan(milik.map((b) => b.bulan))} />
                </Baris>,
                ...milik.map((b) => {
                  const k = b.category!;
                  const boleh = dok.hak.isi && b.bolehSunting;
                  return (
                    <tr key={`${a.accountId}-${k}`} className={boleh ? undefined : 'kunci'}>
                      <td className="lekat1" />
                      <td className="lekat2 pl-6">
                        <TandaKategori k={k} />
                        {NAMA_KATEGORI[k]}
                      </td>
                      {b.bulan.map((v, i) => (
                        <SelIsian
                          key={i}
                          nilai={v}
                          boleh={boleh}
                          label={`${a.code} ${NAMA_KATEGORI[k]} ${BULAN_PENDEK[i]}`}
                          onSimpan={(amount) => mutasiSel.mutate({ b, month: i + 1, amount })}
                        />
                      ))}
                      <td className="text-right tabular-nums">
                        <b>{rp(b.total)}</b>
                      </td>
                    </tr>
                  );
                }),
              ];
            })}
            <Baris ragam="bagian">
              <td className="lekat1" colSpan={2}>
                Total per kategori
              </td>
              <td colSpan={13} />
            </Baris>
            {KATEGORI_PENDAPATAN.map((k, i) => (
              <Baris key={k} ragam="jumlah">
                <td className="lekat1" />
                <td className="lekat2">{NAMA_KATEGORI[k]}</td>
                <SelBulan bulan={perKategori[i]!} />
              </Baris>
            ))}
            <Baris ragam="jumlah">
              <td className="lekat1" />
              <td className="lekat2">TOTAL PENJUALAN</td>
              <SelBulan bulan={semua} />
            </Baris>
          </tbody>
        </Tabel>
      </BungkusTabel>

      <Modal
        terbuka={pilihAkun !== null}
        judul="Tambah akun penjualan"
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
        {calon.length === 0 ? (
          <p>Semua akun penjualan di COA Jurnal sudah ada di anggaran.</p>
        ) : (
          <Bidang label="Akun penjualan dari COA Jurnal">
            {(prop) => (
              <Pilihan
                {...prop}
                value={pilihAkun ?? ''}
                onChange={(e) => {
                  const id = e.currentTarget.value;
                  setPilihAkun(id);
                }}
              >
                <option value="">— pilih akun —</option>
                {calon.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </Pilihan>
            )}
          </Bidang>
        )}
        <p className="mt-3 mb-0 text-xs text-redup">
          Akun dibuat di Mekari Jurnal, bukan di HiBudget. Setelah ditambahkan, isi nilainya per
          kategori penjualan dan per bulan.
        </p>
      </Modal>
    </>
  );
}
