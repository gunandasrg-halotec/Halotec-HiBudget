/**
 * Layar Aturan Waktu Kas (US-18, FR-17, FR-17a, FR-18, K-13, K-25) — mengikuti `P.aturan`
 * pada mockup v1.0: peringatan akun belum tercakup, kartu Pengeluaran (aturan per kelompok
 * akun, dapat dihapus), kartu Penerimaan (aturan tagih per kategori), dan kartu Cara kerja.
 *
 * Kolom "Nilai <bulan>" baru terisi setelah anggaran tahunan dan kas tahunan dibangun
 * (US-21, US-35); sampai itu kolomnya berisi tanda pisah.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  JENIS_AKUN_BIAYA,
  NAMA_KATEGORI,
  NAMA_WAKTU_KAS,
  WAKTU_KAS,
  bolehKemampuan,
  type KodePeran,
  type WaktuKas,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilAkun,
  ambilAturanKas,
  ambilAturanTagih,
  hapusAturanKas,
  tambahAturanKas,
  ubahAturanKas,
  ubahAturanTagih,
  type RingkasanAturan,
} from '../api';
import {
  Bidang,
  BungkusTabel,
  Catatan,
  Isian,
  IsiKartu,
  Kartu,
  KepalaKartu,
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

function PilihWaktu(prop: {
  label: string;
  nilai: WaktuKas;
  bolehUbah: boolean;
  onUbah: (w: WaktuKas) => void;
}) {
  return (
    <Pilihan
      aria-label={prop.label}
      value={prop.nilai}
      disabled={!prop.bolehUbah}
      onChange={(e) => {
        const w = e.currentTarget.value as WaktuKas;
        prop.onUbah(w);
      }}
    >
      {WAKTU_KAS.map((w) => (
        <option key={w} value={w}>
          {NAMA_WAKTU_KAS[w]}
        </option>
      ))}
    </Pilihan>
  );
}

interface IsianAturan {
  label: string;
  timing: WaktuKas;
  accountIds: string[];
}

export function HalamanAturanKas() {
  const saya = usePenggunaMasuk();
  const bolehUbah = bolehKemampuan(
    saya.peran as KodePeran[],
    saya.super,
    'kelola_aturan_waktu_kas',
  );
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data, error } = useQuery({ queryKey: ['aturan-kas'], queryFn: ambilAturanKas });
  const { data: tagih } = useQuery({ queryKey: ['aturan-tagih'], queryFn: ambilAturanTagih });
  const { data: akun } = useQuery({
    queryKey: ['akun', 'biaya'],
    queryFn: () => ambilAkun(),
    enabled: bolehUbah,
  });

  const [isian, setIsian] = useState<IsianAturan | null>(null);
  const [galatIsian, setGalatIsian] = useState<string | null>(null);
  const [akanDihapus, setAkanDihapus] = useState<RingkasanAturan | null>(null);

  const segarkan = () => void klien.invalidateQueries({ queryKey: ['aturan-kas'] });
  const gagal = (e: unknown) => tampilkan(pesanGalat(e));

  const mutasiTambah = useMutation({
    mutationFn: (i: IsianAturan) => tambahAturanKas(i),
    onSuccess: (r) => {
      segarkan();
      setIsian(null);
      setGalatIsian(null);
      tampilkan(`Aturan ${r.label} ditambahkan`);
    },
    onError: (e) => setGalatIsian(pesanGalat(e)),
  });
  const mutasiWaktu = useMutation({
    mutationFn: (v: { id: string; timing: WaktuKas }) => ubahAturanKas(v.id, { timing: v.timing }),
    onSuccess: (r) => {
      segarkan();
      tampilkan(`${r.label}: ${NAMA_WAKTU_KAS[r.timing]}`);
    },
    onError: gagal,
  });
  const mutasiHapus = useMutation({
    mutationFn: (r: RingkasanAturan) => hapusAturanKas(r.id),
    onSuccess: () => {
      segarkan();
      setAkanDihapus(null);
      tampilkan('Aturan dihapus');
    },
    onError: gagal,
  });
  const mutasiTagih = useMutation({
    mutationFn: (v: { category: Parameters<typeof ubahAturanTagih>[1]; timing: WaktuKas }) =>
      ubahAturanTagih(tagih?.tahun ?? 0, v.category, v.timing),
    onSuccess: () => void klien.invalidateQueries({ queryKey: ['aturan-tagih'] }),
    onError: gagal,
  });

  const belum = data?.belumTercakup ?? [];
  const akunBiaya = (akun?.akun ?? []).filter((a) =>
    (JENIS_AKUN_BIAYA as readonly string[]).includes(a.type),
  );
  const tahun = tagih?.tahun ?? '';

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Aturan Waktu Kas"
        keterangan="Jembatan dari anggaran akrual ke anggaran kas: kapan setiap kelompok akun dibayar atau ditagih. Daftar aturan ditetapkan dan dipelihara Asisten Manajer Finance (K-13, K-25)."
        kode={['FR-17', 'FR-17a', 'FR-18', 'K-13', 'K-25']}
        aksi={
          bolehUbah ? (
            <Tombol
              ragam="utama"
              onClick={() => setIsian({ label: '', timing: 'ini_rata', accountIds: [] })}
            >
              + Tambah aturan
            </Tombol>
          ) : null
        }
      />

      {bolehUbah ? null : (
        <Catatan className="mb-3">
          Hanya Asisten Manajer Finance yang dapat menambah, mengubah, atau menghapus aturan.
        </Catatan>
      )}
      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      {data ? (
        belum.length > 0 ? (
          <Catatan ragam="ingat" className="mb-3">
            <b>{belum.length} akun biaya belum tercakup aturan.</b> Nilainya tidak akan muncul di
            anggaran kas:{' '}
            {belum.slice(0, 6).map((a, i) => (
              <span key={a.id}>
                {i > 0 ? ' · ' : ''}
                <span className="font-mono text-xs">{a.code}</span> {a.name}
              </span>
            ))}
            {belum.length > 6 ? ` · dan ${belum.length - 6} lainnya` : ''}.
          </Catatan>
        ) : (
          <Catatan ragam="ok" className="mb-3">
            Seluruh akun biaya sudah tercakup aturan waktu kas.
          </Catatan>
        )
      ) : null}

      {data && data.ganda.length > 0 ? (
        <Catatan ragam="ingat" className="mb-3">
          <b>{data.ganda.length} akun tercakup lebih dari satu aturan</b> dan dapat terhitung dua
          kali:{' '}
          {data.ganda.map((g, i) => (
            <span key={g.id}>
              {i > 0 ? ' · ' : ''}
              <span className="font-mono text-xs">{g.code}</span> ({g.aturan.join(', ')})
            </span>
          ))}
          .
        </Catatan>
      ) : null}

      <div className="grid gap-3.5 lg:grid-cols-[2fr_1fr]">
        <div className="grid content-start gap-3.5">
          <Kartu>
            <KepalaKartu judul="Pengeluaran" />
            <BungkusTabel className="max-h-none rounded-none border-0">
              <Tabel>
                <thead>
                  <tr>
                    <th>Kelompok akun</th>
                    <th>Aturan waktu bayar</th>
                    <th className="text-right">Nilai</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(data?.aturan ?? []).map((r) => (
                    <tr key={r.id}>
                      <td>
                        <b>{r.label}</b>
                        <div className="text-xs text-redup">
                          {r.isCapex
                            ? 'Dari tab CAPEX'
                            : `Akun: ${r.akun.map((a) => a.code).join(', ') || '—'} · ${r.akun.length} akun`}
                        </div>
                      </td>
                      <td>
                        <PilihWaktu
                          label={`Waktu bayar ${r.label}`}
                          nilai={r.timing}
                          bolehUbah={bolehUbah && !mutasiWaktu.isPending}
                          onUbah={(timing) => mutasiWaktu.mutate({ id: r.id, timing })}
                        />
                      </td>
                      <td className="text-right">—</td>
                      <td>
                        {bolehUbah && !r.isCapex ? (
                          <button
                            type="button"
                            className="cursor-pointer bg-transparent p-0 text-bahaya underline underline-offset-2"
                            onClick={() => setAkanDihapus(r)}
                          >
                            Hapus
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            </BungkusTabel>
          </Kartu>

          <Kartu>
            <KepalaKartu judul="Penerimaan (penagihan pendapatan)" />
            <BungkusTabel className="max-h-none rounded-none border-0">
              <Tabel>
                <thead>
                  <tr>
                    <th>Kategori pendapatan</th>
                    <th>Aturan waktu tagih {tahun}</th>
                    <th className="text-right">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {(tagih?.aturan ?? []).map((t) => (
                    <tr key={t.category}>
                      <td>{NAMA_KATEGORI[t.category]}</td>
                      <td>
                        <PilihWaktu
                          label={`Waktu tagih ${NAMA_KATEGORI[t.category]}`}
                          nilai={t.timing}
                          bolehUbah={bolehUbah && !mutasiTagih.isPending}
                          onUbah={(timing) => mutasiTagih.mutate({ category: t.category, timing })}
                        />
                      </td>
                      <td className="text-right">—</td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            </BungkusTabel>
          </Kartu>
        </div>
        <Kartu className="self-start">
          <KepalaKartu judul="Cara kerja" />
          <IsiKartu>
            <p className="mt-0">
              Contoh: gaji bulan Januari dibayar <b>minggu 4 Januari</b>; PPh 22/23 bulan Januari
              dibayar <b>minggu 2 Februari</b>. Kelompok bertanda <i>Non-kas</i> (mis. penyusutan)
              tidak masuk anggaran kas.
            </p>
            <p className="mb-0">
              Perubahan aturan langsung mengubah baris turunan pada Anggaran Kas yang masih{' '}
              <b>Draf</b>; dokumen yang sudah diajukan tidak berubah. Pajak, BPJS, dan kas cadangan
              yang tidak ada di anggaran tahunan dimasukkan sebagai baris manual.
            </p>
          </IsiKartu>
        </Kartu>
      </div>

      <Modal
        terbuka={isian !== null}
        judul="Tambah aturan waktu kas"
        onTutup={() => setIsian(null)}
        kaki={
          <>
            <Tombol onClick={() => setIsian(null)}>Batal</Tombol>
            <Tombol
              ragam="utama"
              disabled={mutasiTambah.isPending}
              onClick={() => {
                if (!isian) return;
                if (!isian.label.trim() || isian.accountIds.length === 0) {
                  setGalatIsian('Uraian dan akun wajib diisi');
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
            <Bidang label="Uraian aturan" galat={galatIsian ?? undefined}>
              {(prop) => (
                <Isian
                  {...prop}
                  placeholder="mis. Pembayaran jasa konsultan"
                  value={isian.label}
                  onChange={(e) => {
                    const label = e.currentTarget.value;
                    setIsian({ ...isian, label });
                  }}
                />
              )}
            </Bidang>
            <Bidang label="Akun yang dicakup (boleh pilih lebih dari satu)">
              {(prop) => (
                <Pilihan
                  {...prop}
                  multiple
                  size={9}
                  className="h-auto"
                  value={isian.accountIds}
                  onChange={(e) => {
                    const accountIds = [...e.currentTarget.selectedOptions].map((o) => o.value);
                    setIsian({ ...isian, accountIds });
                  }}
                >
                  {akunBiaya.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {a.name}
                    </option>
                  ))}
                </Pilihan>
              )}
            </Bidang>
            <Bidang label="Aturan waktu bayar">
              {(prop) => (
                <Pilihan
                  {...prop}
                  value={isian.timing}
                  onChange={(e) => {
                    const timing = e.currentTarget.value as WaktuKas;
                    setIsian({ ...isian, timing });
                  }}
                >
                  {WAKTU_KAS.map((w) => (
                    <option key={w} value={w}>
                      {NAMA_WAKTU_KAS[w]}
                    </option>
                  ))}
                </Pilihan>
              )}
            </Bidang>
            <p className="m-0 text-xs text-redup">
              Aturan menentukan kapan nilai anggaran akrual akun tersebut menjadi pengeluaran kas.
              Satu akun sebaiknya hanya tercakup satu aturan agar tidak terhitung dua kali.
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        terbuka={akanDihapus !== null}
        judul="Hapus aturan waktu kas"
        onTutup={() => setAkanDihapus(null)}
        kaki={
          <>
            <Tombol onClick={() => setAkanDihapus(null)}>Batal</Tombol>
            <Tombol
              ragam="bahaya"
              disabled={mutasiHapus.isPending}
              onClick={() => akanDihapus && mutasiHapus.mutate(akanDihapus)}
            >
              Hapus
            </Tombol>
          </>
        }
      >
        {akanDihapus ? (
          <div className="grid gap-2">
            <p className="m-0">
              Hapus aturan <b>{akanDihapus.label}</b>?
            </p>
            <p className="m-0 text-xs text-redup">
              {akanDihapus.akun.length} akun yang tercakup aturan ini tidak akan lagi muncul sebagai
              pengeluaran di anggaran kas sampai dibuatkan aturan baru.
            </p>
          </div>
        ) : null}
      </Modal>
    </IsiHalaman>
  );
}
