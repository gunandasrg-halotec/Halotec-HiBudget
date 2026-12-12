/**
 * Layar Pengguna & Peran (US-09) — mengikuti `P.user` pada mockup v1.0 (K-01):
 * kepala halaman dengan tombol tambah, peringatan peran tanpa pengguna aktif,
 * tabel pengguna dengan peran dan cakupan yang dapat diubah di tempat, lalu
 * dua catatan tempel dan tabel "Hak tiap peran".
 *
 * Tidak ada kolom kata sandi di mana pun (FR-44d, K-37).
 */
import { useMemo, useState } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KODE_CAKUPAN,
  KODE_PERAN,
  NAMA_CAKUPAN,
  NAMA_PERAN,
  bolehKemampuan,
  type KodeCakupan,
  type KodePeran,
} from '@hibudget/shared';
import {
  GalatApi,
  ambilDaftarPengguna,
  kirimSetelUlang,
  kirimUndangan,
  tambahPengguna,
  ubahCakupanPengguna,
  ubahPeranPengguna,
  ubahStatusPengguna,
  type RingkasanPengguna,
} from '../api';
import {
  Bidang,
  BungkusTabel,
  Baris,
  Catatan,
  Cip,
  IsiKartu,
  Isian,
  Kartu,
  KepalaKartu,
  Modal,
  Pilihan,
  Tabel,
  Tombol,
  useToast,
} from '../komponen';
import { usePenggunaMasuk } from '../tataletak/sesi';

/** Hak utama tiap peran — disalin dari larik `acc` pada mockup v1.0. */
const HAK_PERAN: Record<KodePeran, string> = {
  dir:
    'Super User (K-31): seluruh menu dan seluruh tindakan — menyusun, mengajukan, menyetujui ' +
    'tahap akhir, menutup, membuka kembali dokumen yang ditutup, mengelola master dan pengguna, ' +
    'serta memicu sinkronisasi. Urutan persetujuan tetap berlaku.',
  gaf: 'Menyetujui tahap 1 tahunan; menyetujui kas (paralel); pemicu sinkron; tahun anggaran.',
  amf:
    'Penyusun anggaran tahunan & kas; mengajukan; aturan waktu kas; master proyek/aset. ' +
    'Lintas unit.',
  ama: 'Melihat anggaran dan laporan. Lintas unit. Tidak menyusun/menyetujui (asumsi).',
  staff_mdn: 'Mengisi anggaran tahunan akun/lokasi Medan saja.',
  staff_jkt: 'Mengisi anggaran tahunan akun/lokasi Jakarta saja.',
  admin: 'Pengguna, peran, konfigurasi integrasi. Tidak menyetujui.',
};

/** Cakupan khas tiap peran, seperti kolom Cakupan pada tabel hak di mockup. */
const CAKUPAN_KHAS: Record<KodePeran, string> = {
  dir: 'Semua unit',
  gaf: 'Semua unit',
  amf: 'Semua unit',
  ama: 'Semua unit',
  staff_mdn: 'Akun/lokasi Medan',
  staff_jkt: 'Akun/lokasi Jakarta',
  admin: 'Semua unit',
};

/**
 * Tindakan baris berupa tautan teks yang dipisah titik tengah, seperti kolom terakhir
 * tabel pengguna pada mockup v1.0. Tetap `<button>` agar dapat dinonaktifkan dan terbaca
 * pembaca layar sebagai tindakan, bukan perpindahan halaman.
 */
function TombolTautan({
  warna = 'biasa',
  className,
  ...sisa
}: ButtonHTMLAttributes<HTMLButtonElement> & { warna?: 'biasa' | 'ok' | 'bahaya' }) {
  const KELAS_WARNA = { biasa: 'text-merek-tua', ok: 'text-ok', bahaya: 'text-bahaya' };
  return (
    <button
      type="button"
      {...sisa}
      className={[
        'cursor-pointer bg-transparent p-0 underline underline-offset-2',
        'disabled:cursor-not-allowed disabled:no-underline disabled:opacity-45',
        KELAS_WARNA[warna],
        className ?? '',
      ].join(' ')}
    />
  );
}

function CipStatus({ pengguna }: { pengguna: RingkasanPengguna }) {
  if (pengguna.status === 'menunggu_aktivasi') return <Cip ragam="ingat">Menunggu aktivasi</Cip>;
  if (pengguna.status === 'aktif') return <Cip ragam="ok">Aktif</Cip>;
  return <Cip>Nonaktif</Cip>;
}

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

interface IsianBaru {
  nama: string;
  email: string;
  peran: KodePeran;
  cakupan: KodeCakupan;
}

const ISIAN_KOSONG: IsianBaru = { nama: '', email: '', peran: 'staff_mdn', cakupan: 'medan' };

export function HalamanPengguna() {
  const saya = usePenggunaMasuk();
  const { tampilkan } = useToast();
  const klien = useQueryClient();

  // Matriks hak akses yang sama dipakai API dan layar (SRS §6.2, US-10). Menyembunyikan
  // tombol bukan penegakan: keputusan yang mengikat tetap diambil API (SRS-S05).
  const bolehUbah = bolehKemampuan(saya.peran as KodePeran[], saya.super, 'kelola_pengguna');

  const { data, isPending, error } = useQuery({
    queryKey: ['pengguna'],
    queryFn: ambilDaftarPengguna,
  });

  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [isian, setIsian] = useState<IsianBaru>(ISIAN_KOSONG);
  const [galatIsian, setGalatIsian] = useState<Partial<Record<keyof IsianBaru, string>>>({});

  const segarkan = () => klien.invalidateQueries({ queryKey: ['pengguna'] });

  const mutasiTambah = useMutation({
    // Dibungkus agar argumen kedua milik React Query tidak ikut terkirim ke API.
    mutationFn: (badan: {
      nama: string;
      email: string;
      peran: KodePeran[];
      cakupan: KodeCakupan;
    }) => tambahPengguna(badan),
    onSuccess: async (hasil) => {
      await segarkan();
      setModalTerbuka(false);
      setIsian(ISIAN_KOSONG);
      tampilkan(
        `Pengguna ditambahkan — tautan undangan dikirim ke ${hasil.pengguna.email} (berlaku 72 jam)`,
      );
    },
    onError: (e) => setGalatIsian({ email: pesanGalat(e) }),
  });

  const mutasiPeran = useMutation({
    mutationFn: ({ id, peran }: { id: string; peran: KodePeran }) => ubahPeranPengguna(id, [peran]),
    onSuccess: async (p) => {
      await segarkan();
      tampilkan(`Peran ${p.nama} diubah menjadi ${NAMA_PERAN[p.peran[0] ?? 'admin']}`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const mutasiCakupan = useMutation({
    mutationFn: ({ id, cakupan }: { id: string; cakupan: KodeCakupan }) =>
      ubahCakupanPengguna(id, cakupan),
    onSuccess: async (p) => {
      await segarkan();
      tampilkan(`Cakupan ${p.nama} diubah menjadi ${NAMA_CAKUPAN[p.cakupan]}`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const mutasiStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'aktif' | 'nonaktif' }) =>
      ubahStatusPengguna(id, status),
    onSuccess: async (p) => {
      await segarkan();
      tampilkan(`${p.nama} ${p.status === 'nonaktif' ? 'dinonaktifkan' : 'diaktifkan'}`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const mutasiUndangan = useMutation({
    mutationFn: ({ id }: { id: string; email: string }) => kirimUndangan(id),
    onSuccess: async (_h, v) => {
      await segarkan();
      tampilkan(`Undangan dikirim ulang ke ${v.email}`);
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const mutasiSetelUlang = useMutation({
    mutationFn: ({ id }: { id: string; email: string }) => kirimSetelUlang(id),
    onSuccess: (_h, v) => tampilkan(`Tautan setel ulang kata sandi dikirim ke ${v.email}`),
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const sibuk =
    mutasiPeran.isPending ||
    mutasiCakupan.isPending ||
    mutasiStatus.isPending ||
    mutasiUndangan.isPending ||
    mutasiSetelUlang.isPending;

  const kosong = data?.peranTanpaPenggunaAktif ?? [];

  const simpanBaru = () => {
    const nama = isian.nama.trim();
    const email = isian.email.trim();
    const galat: Partial<Record<keyof IsianBaru, string>> = {};
    if (nama.length < 2) galat.nama = 'Nama lengkap wajib diisi.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) galat.email = 'Format surel tidak sah.';
    setGalatIsian(galat);
    if (Object.keys(galat).length > 0) return;

    mutasiTambah.mutate({ nama, email, peran: [isian.peran], cakupan: isian.cakupan });
  };

  const daftarPeran = useMemo(() => [...KODE_PERAN], []);

  return (
    <div className="mx-auto max-w-[1500px] px-6 pt-5.5 pb-14">
      <div className="mb-4 flex items-start gap-3">
        <div>
          <h1 className="m-0 text-[22px] font-bold tracking-[-0.01em]">Pengguna &amp; Peran</h1>
          <p className="mt-1 max-w-[760px] text-redup">
            Setiap pengguna memiliki <b>peran</b> dan <b>cakupan</b> (Semua unit / Kantor Medan /
            Kantor Jakarta). Peran menentukan apa yang boleh dilakukan, cakupan menentukan akun mana
            yang boleh disentuh (K-30). Tidak ada peran yang menginput realisasi (BR-14).
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-redup">
            {['FR-44', 'FR-44a…FR-44d', 'FR-45', 'K-08', 'K-15', 'K-30', 'K-31'].map((kode) => (
              <span key={kode} className="rounded border border-garis2 px-1.5 py-0.5 font-mono">
                {kode}
              </span>
            ))}
          </div>
        </div>
        <span className="flex-1" />
        {bolehUbah ? (
          <Tombol ragam="utama" onClick={() => setModalTerbuka(true)}>
            + Tambah pengguna
          </Tombol>
        ) : null}
      </div>

      {bolehUbah ? null : (
        <Catatan>Hanya Admin yang dapat menambah pengguna atau mengubah peran.</Catatan>
      )}

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      {kosong.length > 0 ? (
        <Catatan ragam="ingat">
          <b>Peran tanpa pengguna aktif:</b> {kosong.map((r) => NAMA_PERAN[r]).join(' · ')}. Dokumen
          tidak dapat berjalan bila peran penyusun atau penyetuju kosong.
        </Catatan>
      ) : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Surel</th>
              <th>Peran</th>
              <th>Cakupan</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <tr>
                <td colSpan={6}>Memuat pengguna…</td>
              </tr>
            ) : (data?.pengguna.length ?? 0) === 0 ? (
              <tr>
                <td colSpan={6}>Belum ada pengguna.</td>
              </tr>
            ) : (
              data?.pengguna.map((p) => {
                const nonaktif = p.status === 'nonaktif';
                const peranUtama = p.peran[0] ?? 'admin';
                return (
                  <Baris key={p.id} className={nonaktif ? 'opacity-60' : undefined}>
                    <td>
                      <b>{p.nama}</b>{' '}
                      <span className="font-mono text-xs text-redup">
                        {p.id.slice(0, 8)}
                        {p.id === saya.id ? ' · Anda' : ''}
                      </span>
                    </td>
                    <td>{p.email}</td>
                    <td>
                      {bolehUbah ? (
                        <Pilihan
                          aria-label={`Peran ${p.nama}`}
                          value={peranUtama}
                          disabled={sibuk}
                          onChange={(e) =>
                            mutasiPeran.mutate({
                              id: p.id,
                              peran: e.currentTarget.value as KodePeran,
                            })
                          }
                        >
                          {daftarPeran.map((r) => (
                            <option key={r} value={r}>
                              {NAMA_PERAN[r]}
                            </option>
                          ))}
                        </Pilihan>
                      ) : (
                        <Cip ragam="merek">{NAMA_PERAN[peranUtama]}</Cip>
                      )}
                      {p.peran.length > 1 ? (
                        <div className="mt-1 text-xs text-redup">
                          Juga:{' '}
                          {p.peran
                            .slice(1)
                            .map((r) => NAMA_PERAN[r])
                            .join(' · ')}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {bolehUbah ? (
                        <Pilihan
                          aria-label={`Cakupan ${p.nama}`}
                          value={p.cakupan}
                          disabled={sibuk}
                          onChange={(e) =>
                            mutasiCakupan.mutate({
                              id: p.id,
                              cakupan: e.currentTarget.value as KodeCakupan,
                            })
                          }
                        >
                          {KODE_CAKUPAN.map((c) => (
                            <option key={c} value={c}>
                              {NAMA_CAKUPAN[c]}
                            </option>
                          ))}
                        </Pilihan>
                      ) : (
                        <Cip>{NAMA_CAKUPAN[p.cakupan]}</Cip>
                      )}
                    </td>
                    <td>
                      <CipStatus pengguna={p} />
                    </td>
                    <td>
                      {bolehUbah ? (
                        <div className="text-[13px] whitespace-nowrap">
                          {p.status === 'menunggu_aktivasi' ? (
                            <TombolTautan
                              disabled={sibuk}
                              onClick={() => mutasiUndangan.mutate({ id: p.id, email: p.email })}
                            >
                              Kirim ulang undangan
                            </TombolTautan>
                          ) : (
                            <TombolTautan
                              disabled={sibuk || nonaktif}
                              onClick={() => mutasiSetelUlang.mutate({ id: p.id, email: p.email })}
                            >
                              Setel ulang kata sandi
                            </TombolTautan>
                          )}
                          <span className="text-redup"> · </span>
                          <TombolTautan
                            warna={nonaktif ? 'ok' : 'bahaya'}
                            disabled={sibuk || p.id === saya.id}
                            title={
                              p.id === saya.id
                                ? 'Anda tidak dapat menonaktifkan akun Anda sendiri.'
                                : undefined
                            }
                            onClick={() =>
                              mutasiStatus.mutate({
                                id: p.id,
                                status: nonaktif ? 'aktif' : 'nonaktif',
                              })
                            }
                          >
                            {nonaktif ? 'Aktifkan' : 'Nonaktifkan'}
                          </TombolTautan>
                        </div>
                      ) : null}
                    </td>
                  </Baris>
                );
              })
            )}
          </tbody>
        </Tabel>
      </BungkusTabel>

      <p className="mt-2 text-xs text-redup">
        <b>Kata sandi tidak ditetapkan Admin.</b> Pengguna baru menerima tautan undangan lewat surel
        dan menetapkan kata sandinya sendiri saat aktivasi; selama belum diaktifkan, statusnya{' '}
        <b>Menunggu aktivasi</b>. Untuk pengguna yang sudah aktif tersedia{' '}
        <b>Setel ulang kata sandi</b> yang juga mengirim tautan, bukan kata sandi (FR-44d).
      </p>
      <p className="mt-2 text-xs text-redup">
        Cakupan <b>Kantor Medan</b> atau <b>Kantor Jakarta</b> membatasi pengguna pada akun
        berlokasi sama; akun <b>bersama</b> (pembelian, marketing, GAF) hanya dapat diisi pengguna
        bercakupan <b>Semua unit</b>. Lihat kolom Lokasi pada Daftar Akun (COA).
      </p>

      <Kartu className="mt-3.5">
        <KepalaKartu judul="Hak tiap peran" />
        <IsiKartu>
          <BungkusTabel className="max-h-none border-0">
            <Tabel>
              <thead>
                <tr>
                  <th>Peran</th>
                  <th>Cakupan</th>
                  <th>Hak utama</th>
                </tr>
              </thead>
              <tbody>
                {daftarPeran.map((r) => (
                  <tr key={r}>
                    <td>
                      <Cip ragam="merek">{NAMA_PERAN[r]}</Cip>
                      {r === 'dir' ? (
                        <>
                          {' '}
                          <Cip ragam="gelap">Super User</Cip>
                        </>
                      ) : null}
                    </td>
                    <td>{CAKUPAN_KHAS[r]}</td>
                    <td>{HAK_PERAN[r]}</td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          </BungkusTabel>
        </IsiKartu>
      </Kartu>

      <Modal
        terbuka={modalTerbuka}
        judul="Tambah pengguna"
        onTutup={() => setModalTerbuka(false)}
        kaki={
          <>
            <Tombol onClick={() => setModalTerbuka(false)}>Batal</Tombol>
            <Tombol ragam="utama" disabled={mutasiTambah.isPending} onClick={simpanBaru}>
              Simpan
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          <Bidang label="Nama lengkap" galat={galatIsian.nama}>
            {(prop) => (
              <Isian
                {...prop}
                placeholder="mis. Andi Saputra"
                value={isian.nama}
                onChange={(e) => {
                  const nilai = e.currentTarget.value;
                  setIsian((l) => ({ ...l, nama: nilai }));
                }}
              />
            )}
          </Bidang>
          <Bidang label="Surel" galat={galatIsian.email}>
            {(prop) => (
              <Isian
                {...prop}
                type="email"
                placeholder="nama@halotec.co.id"
                value={isian.email}
                onChange={(e) => {
                  const nilai = e.currentTarget.value;
                  setIsian((l) => ({ ...l, email: nilai }));
                }}
              />
            )}
          </Bidang>
          <Bidang label="Peran">
            {(prop) => (
              <Pilihan
                {...prop}
                value={isian.peran}
                onChange={(e) => {
                  const nilai = e.currentTarget.value as KodePeran;
                  setIsian((l) => ({ ...l, peran: nilai }));
                }}
              >
                {daftarPeran.map((r) => (
                  <option key={r} value={r}>
                    {NAMA_PERAN[r]}
                  </option>
                ))}
              </Pilihan>
            )}
          </Bidang>
          <Bidang label="Cakupan">
            {(prop) => (
              <Pilihan
                {...prop}
                value={isian.cakupan}
                onChange={(e) => {
                  const nilai = e.currentTarget.value as KodeCakupan;
                  setIsian((l) => ({ ...l, cakupan: nilai }));
                }}
              >
                {KODE_CAKUPAN.map((c) => (
                  <option key={c} value={c}>
                    {NAMA_CAKUPAN[c]}
                  </option>
                ))}
              </Pilihan>
            )}
          </Bidang>
          <p className="text-xs text-redup">
            Peran menentukan apa yang boleh dilakukan; <b>cakupan</b> menentukan akun mana yang
            boleh disentuh (K-30). Akun bersama hanya untuk cakupan Semua unit.
          </p>
          <p className="text-xs text-redup">
            <b>Tanpa kolom kata sandi.</b> HiBudget mengirim tautan undangan ke surel pengguna;
            pengguna sendiri yang menetapkan kata sandinya saat aktivasi, dan Admin tidak pernah
            mengetahuinya. Tautan berlaku 72 jam dan dapat dikirim ulang (FR-44d).
          </p>
        </div>
      </Modal>
    </div>
  );
}
