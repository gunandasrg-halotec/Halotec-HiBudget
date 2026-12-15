/**
 * Impor Daftar Akun (COA) dari berkas ekspor Mekari Jurnal — ENT-05, FR-02, BR-04.
 *
 * Selama MCP Jurnal belum terbit, berkas `.xlsx` hasil ekspor Daftar Akun dari Jurnal adalah
 * jalan mengisi COA. Berkas diperiksa lebih dulu (pratinjau akun baru, berubah, dan yang tidak
 * ada di berkas), baru diterapkan. Impor tidak menghapus akun dan tidak mengubah lokasi akun
 * yang sudah ada. Pola modal sama dengan impor Excel anggaran tahunan (US-67).
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GalatApi, imporCoa, type HasilImporCoa } from '../../api';
import { Catatan, Modal, Tombol, useToast } from '../../komponen';
import { keBase64 } from '../anggaran-tahunan/TombolExcel';

const NAMA_LOKASI = { medan: 'Medan', jakarta: 'Jakarta', bersama: 'Bersama' } as const;
const CONTOH = 50;

export function TombolImporCoa() {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [terbuka, setTerbuka] = useState(false);
  const [isi, setIsi] = useState<string | null>(null);
  const [namaBerkas, setNamaBerkas] = useState('');
  const [hasil, setHasil] = useState<HasilImporCoa | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const tutup = () => {
    setTerbuka(false);
    setIsi(null);
    setNamaBerkas('');
    setHasil(null);
    setGalat(null);
  };

  const periksa = useMutation({
    mutationFn: async (berkas: File) => {
      const b64 = keBase64(await berkas.arrayBuffer());
      setIsi(b64);
      setNamaBerkas(berkas.name);
      return imporCoa(b64, false);
    },
    onSuccess: (h) => {
      setHasil(h);
      setGalat(null);
    },
    onError: (e) => {
      setHasil(null);
      setGalat(e instanceof GalatApi ? e.message : 'Berkas gagal diperiksa.');
    },
  });

  const terapkan = useMutation({
    mutationFn: () => imporCoa(isi!, true),
    onSuccess: (h) => {
      void klien.invalidateQueries();
      tutup();
      tampilkan(`COA diimpor — ${h.akunBaru.length} akun baru, ${h.akunBerubah.length} diperbarui`);
    },
    onError: (e) => setGalat(e instanceof GalatApi ? e.message : 'Impor gagal. Coba lagi.'),
  });

  const sibuk = periksa.isPending || terapkan.isPending;
  const adaPerubahan =
    hasil !== null &&
    (hasil.akunBaru.length > 0 || hasil.akunBerubah.length > 0 || hasil.kelompokBaru > 0);
  const bisa = hasil !== null && hasil.galat.length === 0 && adaPerubahan;

  return (
    <>
      <Tombol onClick={() => setTerbuka(true)}>Impor COA dari Jurnal</Tombol>
      <Modal
        terbuka={terbuka}
        judul="Impor Daftar Akun dari Jurnal"
        onTutup={tutup}
        lebar="w-[min(760px,96vw)]"
        kaki={
          <>
            <Tombol onClick={tutup} disabled={terapkan.isPending}>
              Batal
            </Tombol>
            <Tombol ragam="utama" disabled={!bisa || sibuk} onClick={() => terapkan.mutate()}>
              {terapkan.isPending ? 'Menerapkan…' : 'Terapkan impor'}
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          <div>
            <label htmlFor="berkas-coa" className="text-xs font-semibold text-[#4a5753]">
              Berkas Daftar Akun (.xlsx)
            </label>
            <input
              id="berkas-coa"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="mt-1 block"
              disabled={sibuk}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) periksa.mutate(f);
              }}
            />
            <div className="mt-1 text-xs text-redup">
              Di Mekari Jurnal buka <b>Daftar Akun</b>, lalu <b>Ekspor → Excel</b>. Kolom{' '}
              <b>*NamaAkun</b> dan <b>NomorAkun</b> wajib; indentasi nama menandai kelompok. Impor
              tidak menghapus akun dan tidak mengubah lokasi akun yang sudah ada.
            </div>
          </div>

          {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}
          {periksa.isPending ? (
            <div className="text-xs text-redup">Memeriksa {namaBerkas}…</div>
          ) : null}

          {hasil ? (
            <section aria-label="Pratinjau impor COA">
              {hasil.galat.length > 0 ? (
                <Catatan ragam="bahaya">
                  <b>{hasil.galat.length} galat — impor tidak dapat diterapkan.</b>
                  <ul className="m-0 mt-1 max-h-40 overflow-auto pl-4">
                    {hasil.galat.slice(0, CONTOH).map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                </Catatan>
              ) : adaPerubahan ? (
                <Catatan ragam="ok">
                  Berkas sah: {hasil.jumlahAkun} akun dibaca. <b>{hasil.akunBaru.length} baru</b>,{' '}
                  <b>{hasil.akunBerubah.length} diperbarui</b>, {hasil.akunTetap} tetap. Impor
                  tercatat di Log Audit.
                </Catatan>
              ) : (
                <Catatan ragam="info">
                  Semua {hasil.jumlahAkun} akun sudah sama dengan HiBudget. Tidak ada yang perlu
                  diimpor.
                </Catatan>
              )}
              {hasil.tidakDiBerkas.length > 0 ? (
                <Catatan ragam="ingat">
                  {hasil.tidakDiBerkas.length} akun di HiBudget tidak ada di berkas dan dibiarkan:{' '}
                  {hasil.tidakDiBerkas
                    .slice(0, 10)
                    .map((a) => `${a.kode} ${a.nama}`)
                    .join(', ')}
                  {hasil.tidakDiBerkas.length > 10 ? ', …' : ''}
                </Catatan>
              ) : null}

              {hasil.akunBaru.length > 0 || hasil.akunBerubah.length > 0 ? (
                <div className="max-h-72 overflow-auto rounded-lg border border-garis">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        <th className="px-2 py-1 text-left">Kode</th>
                        <th className="px-2 py-1 text-left">Nama akun</th>
                        <th className="px-2 py-1 text-left">Perubahan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hasil.akunBaru.slice(0, CONTOH).map((a) => (
                        <tr key={a.kode} className="border-t border-garis2">
                          <td className="px-2 py-1 font-mono">{a.kode}</td>
                          <td className="px-2 py-1">{a.nama}</td>
                          <td className="px-2 py-1">
                            Baru{a.kelompok ? ' · kelompok' : ''} · lokasi {NAMA_LOKASI[a.lokasi]}
                          </td>
                        </tr>
                      ))}
                      {hasil.akunBerubah.slice(0, CONTOH).map((a) => (
                        <tr key={a.kode} className="border-t border-garis2">
                          <td className="px-2 py-1 font-mono">{a.kode}</td>
                          <td className="px-2 py-1">
                            {a.namaLama !== a.namaBaru
                              ? `${a.namaLama} → ${a.namaBaru}`
                              : a.namaBaru}
                          </td>
                          <td className="px-2 py-1">{a.perubahan.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {hasil.akunBaru.length > CONTOH || hasil.akunBerubah.length > CONTOH ? (
                    <div className="px-2 py-1 text-xs text-redup">
                      Menampilkan {CONTOH} pertama per jenis perubahan.
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
