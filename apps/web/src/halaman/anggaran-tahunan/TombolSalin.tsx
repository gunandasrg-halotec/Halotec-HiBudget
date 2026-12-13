/**
 * Salin dari tahun lalu (US-25, FR-12, API-16) — tombol "Salin dari realisasi tahun lalu" pada
 * kepala Anggaran Tahunan mockup. FR-12 meminta dua sumber, jadi modal memilih realisasi
 * (Jurnal) atau anggaran tahun lalu, memperingatkan bahwa nilai yang ada ditimpa, dan baru
 * menyalin setelah konfirmasi. Hanya penyusun utama selama dokumen dapat disunting.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GalatApi, salinTahunLalu, type RingkasanAnggaranTahunan } from '../../api';
import { Bidang, Catatan, Modal, Pilihan, Tombol, useToast } from '../../komponen';

type Sumber = 'realisasi' | 'anggaran';

export function TombolSalin({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [terbuka, setTerbuka] = useState(false);
  const [sumber, setSumber] = useState<Sumber>('realisasi');
  const [galat, setGalat] = useState<string | null>(null);
  const lalu = year - 1;

  const tutup = () => {
    setTerbuka(false);
    setGalat(null);
  };

  const mutasi = useMutation({
    mutationFn: () => salinTahunLalu(year, sumber),
    onSuccess: (h) => {
      for (const k of ['baris-anggaran', 'laba-rugi', 'akun', 'proyek']) {
        void klien.invalidateQueries({ queryKey: [k] });
      }
      tutup();
      tampilkan(
        `Disalin dari ${h.sumber === 'realisasi' ? 'realisasi' : 'anggaran'} ${h.dariTahun} — ` +
          `${h.akun} akun` +
          (h.dilewati.length ? `; ${h.dilewati.length} akun tidak aktif dilewati` : ''),
      );
    },
    onError: (e) => setGalat(e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.'),
  });

  return (
    <>
      <Tombol onClick={() => setTerbuka(true)}>Salin dari tahun lalu</Tombol>
      <Modal
        terbuka={terbuka}
        judul={`Salin nilai awal dari ${lalu}`}
        onTutup={tutup}
        kaki={
          <>
            <Tombol onClick={tutup}>Batal</Tombol>
            <Tombol ragam="bahaya" disabled={mutasi.isPending} onClick={() => mutasi.mutate()}>
              Salin dan timpa
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          <Bidang label="Sumber" galat={galat ?? undefined}>
            {(prop) => (
              <Pilihan
                {...prop}
                value={sumber}
                onChange={(e) => {
                  const v = e.currentTarget.value as Sumber;
                  setSumber(v);
                }}
              >
                <option value="realisasi">Realisasi {lalu} (dari Jurnal)</option>
                <option value="anggaran">Anggaran tahunan {lalu}</option>
              </Pilihan>
            )}
          </Bidang>
          <Catatan ragam="bahaya">
            Seluruh nilai Pendapatan, HPP, Beban Operasional, dan Lain-lain pada Anggaran Tahunan{' '}
            {year} versi {dok.version} akan <b>ditimpa</b>. CAPEX dan nilai proyek tidak berubah.
            Tindakan ini tercatat di Log Audit.
          </Catatan>
          {sumber === 'realisasi' ? (
            <p className="text-xs text-redup">
              Realisasi Jurnal tidak berkategori; pendapatan ditaruh pada kategori Berkontrak dan
              dapat dipindahkan per sel setelahnya.
            </p>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
