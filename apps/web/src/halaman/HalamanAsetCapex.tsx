/**
 * Layar Item Aset CAPEX (US-17, FR-09, K-10) — mengikuti `P.aset` pada mockup v1.0: tabel
 * ID · Item aset · Kategori aset · Bulan perolehan · Anggaran, baris Total CAPEX, dan modal
 * "Tambah item aset CAPEX" (nama, kategori, bulan perolehan, nilai perolehan).
 *
 * Kolom tindakan Ubah · Hapus memenuhi kriteria US-17 (tambah/ubah/hapus item); mockup hanya
 * menampilkan tombol tambah. Nilai per bulan disunting pada tab CAPEX Anggaran Tahunan (US-22).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BULAN_PANJANG,
  KATEGORI_ASET,
  bolehKemampuan,
  formatRupiah,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilItemCapex,
  hapusItemCapex,
  tambahItemCapex,
  ubahItemCapex,
  type RingkasanItemCapex,
} from '../api';
import {
  Bidang,
  BungkusTabel,
  Catatan,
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
import { bacaRupiah } from './HalamanTahunAnggaran';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

type IsianAset =
  | { jenis: 'tambah'; name: string; category: string; month: number; nilai: string }
  | { jenis: 'ubah'; id: string; code: string; name: string; category: string };

/** Nama bulan yang bernilai, contoh "Maret, Juni"; "—" bila belum ada. */
export function bulanPerolehan(bulan: string[]): string {
  const ada = bulan.flatMap((v, i) => (Number(v) !== 0 ? [BULAN_PANJANG[i]] : []));
  return ada.length ? ada.join(', ') : '—';
}

export function HalamanAsetCapex() {
  const saya = usePenggunaMasuk();
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const { data, error } = useQuery({ queryKey: ['capex'], queryFn: () => ambilItemCapex() });

  const tahun = data?.tahun ?? null;
  const status = data?.dokumen?.status;
  // Mockup `annualLocked`: hanya saat dokumen draf atau berlaku (K-24, BR-02).
  const terkunci = status === 'diajukan' || status === 'ditutup';
  const bolehUbah =
    bolehKemampuan(saya.peran as KodePeran[], saya.super, 'kelola_master') && !terkunci;

  const [isian, setIsian] = useState<IsianAset | null>(null);
  const [galatIsian, setGalatIsian] = useState<string | null>(null);
  const [akanDihapus, setAkanDihapus] = useState<RingkasanItemCapex | null>(null);

  const segarkan = () => void klien.invalidateQueries({ queryKey: ['capex'] });
  const tutup = () => {
    setIsian(null);
    setGalatIsian(null);
  };

  const mutasiSimpan = useMutation({
    mutationFn: (i: IsianAset) => {
      if (i.jenis === 'ubah') return ubahItemCapex(i.id, { name: i.name, category: i.category });
      return tambahItemCapex({
        year: tahun ?? 0,
        name: i.name,
        category: i.category,
        month: i.month,
        amount: bacaRupiah(i.nilai) ?? '',
      });
    },
    onSuccess: (a, i) => {
      segarkan();
      tutup();
      tampilkan(i.jenis === 'tambah' ? 'Item aset ditambahkan' : `Item ${a.code} diperbarui`);
    },
    onError: (e) => setGalatIsian(pesanGalat(e)),
  });

  const mutasiHapus = useMutation({
    mutationFn: (a: RingkasanItemCapex) => hapusItemCapex(a.id, tahun ?? 0),
    onSuccess: (_, a) => {
      segarkan();
      setAkanDihapus(null);
      tampilkan(`Item ${a.code} dihapus`);
    },
    onError: (e) => {
      setAkanDihapus(null);
      tampilkan(pesanGalat(e));
    },
  });

  const simpan = () => {
    if (!isian) return;
    if (isian.name.trim().length < 2) {
      setGalatIsian('Nama item aset wajib diisi');
      return;
    }
    if (isian.jenis === 'tambah') {
      const nilai = bacaRupiah(isian.nilai);
      if (nilai === null || nilai.startsWith('-') || Number(nilai) === 0) {
        setGalatIsian('Isi nilai perolehan lebih dari nol');
        return;
      }
    }
    mutasiSimpan.mutate(isian);
  };

  const item = data?.item ?? [];

  return (
    <IsiHalaman>
      <KepalaLayar
        judul="Item Aset CAPEX"
        keterangan="Daftar item aset yang dianggarkan. Item ditambahkan langsung di HiBudget; hanya anggaran perolehan (tanpa penyusutan)."
        kode={['FR-09', 'K-10']}
        aksi={
          bolehUbah ? (
            <Tombol
              ragam="utama"
              onClick={() =>
                setIsian({
                  jenis: 'tambah',
                  name: '',
                  category: KATEGORI_ASET[0],
                  month: 1,
                  nilai: '',
                })
              }
            >
              + Tambah item aset
            </Tombol>
          ) : null
        }
      />

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}
      {terkunci ? (
        <Catatan ragam="ingat" className="mb-3.5">
          Anggaran tahunan {tahun} sedang {status === 'ditutup' ? 'ditutup' : 'diajukan'}; item aset
          tidak dapat ditambah atau dihapus.
        </Catatan>
      ) : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th>ID</th>
              <th>Item aset</th>
              <th>Kategori aset</th>
              <th>Bulan perolehan</th>
              <th className="text-right">Anggaran {tahun ?? ''} (Rp)</th>
              {bolehUbah ? <th>Tindakan</th> : null}
            </tr>
          </thead>
          <tbody>
            {item.length === 0 ? (
              <tr>
                <td colSpan={bolehUbah ? 6 : 5}>Belum ada item aset.</td>
              </tr>
            ) : (
              item.map((a) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs text-[#5b6c82]">{a.code}</td>
                  <td>{a.name}</td>
                  <td>{a.category}</td>
                  <td>{bulanPerolehan(a.bulan)}</td>
                  <td className="text-right">{formatRupiah(Number(a.total))}</td>
                  {bolehUbah ? (
                    <td className="whitespace-nowrap">
                      <TombolTautan
                        aria-label={`Ubah ${a.code}`}
                        onClick={() =>
                          setIsian({
                            jenis: 'ubah',
                            id: a.id,
                            code: a.code,
                            name: a.name,
                            category: a.category,
                          })
                        }
                      >
                        Ubah
                      </TombolTautan>
                      {' · '}
                      <TombolTautan
                        warna="bahaya"
                        aria-label={`Hapus ${a.code}`}
                        onClick={() => setAkanDihapus(a)}
                      >
                        Hapus
                      </TombolTautan>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
            <tr className="font-bold">
              <td colSpan={4}>Total CAPEX</td>
              <td className="text-right">{formatRupiah(Number(data?.total ?? 0))}</td>
              {bolehUbah ? <td /> : null}
            </tr>
          </tbody>
        </Tabel>
      </BungkusTabel>
      <p className="mt-2 text-xs text-redup">
        Nilai per bulan dapat disunting pada tab CAPEX di Anggaran Tahunan. CAPEX ditampilkan
        sebagai memo di luar laba rugi (FR-14b). Perubahan tercatat di Log Audit.
      </p>

      <Modal
        terbuka={isian !== null}
        judul={isian?.jenis === 'ubah' ? `Ubah item aset ${isian.code}` : 'Tambah item aset CAPEX'}
        onTutup={tutup}
        kaki={
          <>
            <Tombol onClick={tutup}>Batal</Tombol>
            <Tombol ragam="utama" disabled={mutasiSimpan.isPending} onClick={simpan}>
              Simpan
            </Tombol>
          </>
        }
      >
        {isian ? (
          <div className="grid gap-3">
            <Bidang label="Nama item aset" galat={galatIsian ?? undefined}>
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
            <Bidang label="Kategori aset">
              {(prop) => (
                <Pilihan
                  {...prop}
                  value={isian.category}
                  onChange={(e) => {
                    const category = e.currentTarget.value;
                    setIsian({ ...isian, category });
                  }}
                >
                  {KATEGORI_ASET.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </Pilihan>
              )}
            </Bidang>
            {isian.jenis === 'tambah' ? (
              <>
                <Bidang label="Bulan perolehan">
                  {(prop) => (
                    <Pilihan
                      {...prop}
                      value={isian.month}
                      onChange={(e) => {
                        const month = Number(e.currentTarget.value);
                        setIsian({ ...isian, month });
                      }}
                    >
                      {BULAN_PANJANG.map((b, i) => (
                        <option key={b} value={i + 1}>
                          {b}
                        </option>
                      ))}
                    </Pilihan>
                  )}
                </Bidang>
                <Bidang label="Nilai perolehan (Rp)">
                  {(prop) => (
                    <Isian
                      {...prop}
                      inputMode="decimal"
                      placeholder="mis. 150.000.000"
                      value={isian.nilai}
                      onChange={(e) => {
                        const nilai = e.currentTarget.value;
                        setIsian({ ...isian, nilai });
                      }}
                    />
                  )}
                </Bidang>
              </>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        terbuka={akanDihapus !== null}
        judul="Hapus item aset"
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
          <p>
            Hapus <b>{akanDihapus.code}</b> {akanDihapus.name}? Anggarannya sebesar{' '}
            <b>{formatRupiah(Number(akanDihapus.total))}</b> pada {tahun} ikut terhapus.
          </p>
        ) : null}
      </Modal>
    </IsiHalaman>
  );
}
