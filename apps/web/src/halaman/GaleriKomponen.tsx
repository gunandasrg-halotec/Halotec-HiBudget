/**
 * Galeri komponen (US-04) — memperlihatkan seluruh token dan komponen dasar
 * berdampingan, agar perbedaan dengan mockup v1.0 langsung terlihat (K-01).
 * Halaman ini perkakas pengembangan; tata letak aplikasi dibangun pada US-05.
 */
import { useState } from 'react';
import { formatJuta, formatRupiah, formatPersen } from '@hibudget/shared';
import {
  Baris,
  BilahKemajuan,
  Bidang,
  BungkusTabel,
  Cip,
  Catatan,
  IsiKartu,
  Isian,
  Kartu,
  KepalaKartu,
  Kpi,
  Modal,
  Pilihan,
  Segmen,
  Tab,
  Tabel,
  Tombol,
  useToast,
} from '../komponen';

const WARNA = [
  ['Merek', 'bg-merek'],
  ['Merek tua', 'bg-merek-tua'],
  ['Merek muda', 'bg-merek-muda'],
  ['Arang', 'bg-arang'],
  ['Latar', 'bg-latar'],
  ['Garis', 'bg-garis'],
  ['Ok', 'bg-ok'],
  ['Ingat', 'bg-ingat'],
  ['Bahaya', 'bg-bahaya'],
  ['Info', 'bg-info'],
] as const;

const BARIS_CONTOH = [
  { kode: '4-10000', nama: 'Autogate System Sales', anggaran: 22_000, realisasi: 19_480 },
  { kode: '4-20000', nama: 'BPA Sales', anggaran: 950, realisasi: 1_012 },
  { kode: '4-30000', nama: 'Maintenance Sales', anggaran: 6_300, realisasi: 5_110 },
];

export function GaleriKomponen() {
  const [tab, setTab] = useState('token');
  const [segmen, setSegmen] = useState('rp');
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const { tampilkan } = useToast();

  const totalAnggaran = BARIS_CONTOH.reduce((j, b) => j + b.anggaran, 0);
  const totalRealisasi = BARIS_CONTOH.reduce((j, b) => j + b.realisasi, 0);

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-6">
      <header className="mb-4">
        <h1 className="m-0 text-[22px] font-bold tracking-[-0.01em]">Galeri komponen</h1>
        <p className="mt-1 max-w-[760px] text-redup">
          Token desain dan komponen dasar HiBudget, diturunkan dari mockup v1.0.
        </p>
      </header>

      <Tab
        aktif={tab}
        onPilih={setTab}
        item={[
          { kunci: 'token', label: 'Token' },
          { kunci: 'komponen', label: 'Komponen' },
          { kunci: 'tabel', label: 'Tabel' },
        ]}
      />

      {tab === 'token' && (
        <Kartu>
          <KepalaKartu judul="Palet warna" />
          <IsiKartu>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {WARNA.map(([nama, kelas]) => (
                <div key={nama}>
                  <div className={`h-12 rounded-lg border border-garis ${kelas}`} />
                  <div className="mt-1 text-xs text-redup">{nama}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-1 text-sm">
              <div>
                Rupiah penuh: <b className="angka">{formatRupiah(1234567890.5)}</b>
              </div>
              <div>
                Dalam juta: <b className="angka">{formatJuta(1234.5)}</b>
              </div>
              <div>
                Persentase: <b className="angka">{formatPersen(0.8734)}</b>
              </div>
            </div>
          </IsiKartu>
        </Kartu>
      )}

      {tab === 'komponen' && (
        <>
          <div className="mb-4 grid gap-3.5 sm:grid-cols-3">
            <Kpi
              label="Anggaran pendapatan"
              nilai={formatJuta(totalAnggaran)}
              keterangan="Tahun berjalan"
            />
            <Kpi
              label="Realisasi"
              nilai={formatJuta(totalRealisasi)}
              keterangan={`${formatPersen(totalRealisasi / totalAnggaran)} dari anggaran`}
            />
            <Kpi
              label="Selisih"
              nilai={formatJuta(totalRealisasi - totalAnggaran)}
              keterangan="Kurang dari anggaran"
              negatif={totalRealisasi < totalAnggaran}
            />
          </div>

          <Kartu>
            <KepalaKartu judul="Tombol, cip, dan catatan" aksi={<Cip ragam="merek">Contoh</Cip>} />
            <IsiKartu>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Tombol ragam="utama" onClick={() => tampilkan('Perubahan disimpan.')}>
                  Simpan
                </Tombol>
                <Tombol onClick={() => setModalTerbuka(true)}>Buka dialog</Tombol>
                <Tombol ragam="ok">Setujui</Tombol>
                <Tombol ragam="bahaya">Tolak</Tombol>
                <Tombol ukuran="kecil">Kecil</Tombol>
                <Tombol disabled>Nonaktif</Tombol>
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Cip>Netral</Cip>
                <Cip ragam="ok">Disetujui</Cip>
                <Cip ragam="ingat">Menunggu</Cip>
                <Cip ragam="bahaya">Ditolak</Cip>
                <Cip ragam="info">Tersinkron</Cip>
                <Cip ragam="gelap">Terkunci</Cip>
              </div>

              <Catatan>Angka pada halaman ini adalah data ilustrasi.</Catatan>
              <Catatan ragam="ingat">Periode sedang ditutup; penyuntingan dikunci.</Catatan>

              <div className="mb-3 flex flex-wrap items-center gap-4">
                <Segmen
                  aria-label="Satuan tampilan"
                  aktif={segmen}
                  onPilih={setSegmen}
                  item={[
                    { kunci: 'rp', label: 'Rupiah' },
                    { kunci: 'juta', label: 'Juta' },
                    { kunci: 'persen', label: '%' },
                  ]}
                />
                <div className="w-40">
                  <BilahKemajuan
                    persen={(totalRealisasi / totalAnggaran) * 100}
                    ragam="ok"
                    label="Serapan anggaran"
                  />
                </div>
              </div>

              <div className="grid max-w-md gap-2.5">
                <Bidang label="Nama akun" petunjuk="Seperti tertulis pada Jurnal.">
                  {(p) => <Isian {...p} defaultValue="Autogate System Sales" />}
                </Bidang>
                <Bidang label="Lokasi" galat="Lokasi wajib dipilih.">
                  {(p) => (
                    <Pilihan {...p} defaultValue="">
                      <option value="">— pilih —</option>
                      <option value="medan">Medan</option>
                      <option value="jakarta">Jakarta</option>
                      <option value="bersama">Bersama</option>
                    </Pilihan>
                  )}
                </Bidang>
              </div>
            </IsiKartu>
          </Kartu>
        </>
      )}

      {tab === 'tabel' && (
        <Kartu>
          <KepalaKartu judul="Pendapatan per akun (ilustrasi)" />
          <IsiKartu>
            <BungkusTabel>
              <Tabel>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Akun</th>
                    <th className="angka">Anggaran (Rp juta)</th>
                    <th className="angka">Realisasi (Rp juta)</th>
                    <th className="angka">Serapan</th>
                  </tr>
                </thead>
                <tbody>
                  <Baris ragam="bagian">
                    <td colSpan={5}>Pendapatan (4-00000)</td>
                  </Baris>
                  {BARIS_CONTOH.map((b, urutan) => (
                    <Baris key={b.kode} ragam={urutan % 2 === 1 ? 'selang' : 'biasa'}>
                      <td className="font-mono text-xs">{b.kode}</td>
                      <td>{b.nama}</td>
                      <td className="angka">{b.anggaran.toLocaleString('id-ID')}</td>
                      <td className="angka">{b.realisasi.toLocaleString('id-ID')}</td>
                      <td className="angka">{formatPersen(b.realisasi / b.anggaran)}</td>
                    </Baris>
                  ))}
                  <Baris ragam="jumlah">
                    <td colSpan={2}>Jumlah</td>
                    <td className="angka">{totalAnggaran.toLocaleString('id-ID')}</td>
                    <td className="angka">{totalRealisasi.toLocaleString('id-ID')}</td>
                    <td className="angka">{formatPersen(totalRealisasi / totalAnggaran)}</td>
                  </Baris>
                </tbody>
              </Tabel>
            </BungkusTabel>
          </IsiKartu>
        </Kartu>
      )}

      <Modal
        terbuka={modalTerbuka}
        judul="Contoh dialog"
        onTutup={() => setModalTerbuka(false)}
        kaki={
          <>
            <Tombol onClick={() => setModalTerbuka(false)}>Batal</Tombol>
            <Tombol
              ragam="utama"
              onClick={() => {
                setModalTerbuka(false);
                tampilkan('Dialog ditutup.');
              }}
            >
              Selesai
            </Tombol>
          </>
        }
      >
        <p className="m-0">
          Dialog mengikuti gaya mockup: lebar paling besar 520 piksel, dapat ditutup dengan Esc.
        </p>
      </Modal>
    </div>
  );
}
