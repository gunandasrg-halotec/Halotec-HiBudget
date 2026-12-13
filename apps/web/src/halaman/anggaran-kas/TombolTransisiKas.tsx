/**
 * Tombol transisi status anggaran kas bulanan (API-25, FR-23a, FR-23c, K-12, K-20) — mockup
 * `P.kas`: "Ajukan untuk persetujuan", "Tutup anggaran <bulan>", "Buka kembali" (alasan wajib,
 * khusus Direktur), serta "Tolak" (alasan wajib) dan "Setujui" bagi penyetuju yang kursinya
 * belum terisi. Tiap tombol hanya tampil bila `dok.hak` mengizinkan; API memeriksa ulang.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BULAN_PANJANG } from '@hibudget/shared';
import {
  GalatApi,
  ajukanAnggaranKas,
  bukaKembaliAnggaranKas,
  setujuiAnggaranKas,
  tolakAnggaranKas,
  tutupAnggaranKas,
  type RincianAnggaranKas,
} from '../../api';
import { Bidang, Isian, IsianPanjang, Modal, Tombol, useToast } from '../../komponen';

const pesanGalat = (e: unknown) =>
  e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';

type Jenis = 'tutup' | 'buka' | 'tolak';

export function TombolTransisiKas({ dok }: { dok: RincianAnggaranKas }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [modal, setModal] = useState<Jenis | null>(null);
  const [isi, setIsi] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const bulan = BULAN_PANJANG[dok.month - 1];

  const segarkan = () => {
    void klien.invalidateQueries({ queryKey: ['anggaran-kas', dok.year] });
    void klien.invalidateQueries({ queryKey: ['kotak-persetujuan'] });
  };
  const tutupModal = () => {
    setModal(null);
    setIsi('');
    setGalat(null);
  };

  const ajukan = useMutation({
    mutationFn: () => ajukanAnggaranKas(dok.year, dok.month),
    onSuccess: () => {
      segarkan();
      tampilkan('Diajukan ke GAF Manajer dan Direktur (paralel)');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  const setuju = useMutation({
    mutationFn: () => setujuiAnggaranKas(dok.year, dok.month),
    onSuccess: () => {
      segarkan();
      tampilkan('Keputusan Anda tercatat');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });
  const kirim = useMutation({
    mutationFn: (jenis: Jenis) => {
      const teks = isi.trim();
      if (jenis === 'tutup') return tutupAnggaranKas(dok.year, dok.month, teks || null);
      if (jenis === 'buka') return bukaKembaliAnggaranKas(dok.year, dok.month, teks);
      return tolakAnggaranKas(dok.year, dok.month, teks);
    },
    onSuccess: (_, jenis) => {
      segarkan();
      tutupModal();
      tampilkan(
        jenis === 'tutup'
          ? `Anggaran Kas ${bulan} ditutup dan terkunci`
          : jenis === 'buka'
            ? `Anggaran Kas ${bulan} dibuka kembali`
            : 'Dikembalikan ke penyusun',
      );
    },
    onError: (e) => setGalat(pesanGalat(e)),
  });

  const simpan = () => {
    if (modal !== 'tutup' && !isi.trim()) {
      setGalat('Alasan wajib diisi');
      return;
    }
    kirim.mutate(modal!);
  };

  const JUDUL: Record<Jenis, string> = {
    tutup: `Tutup Anggaran Kas ${bulan} ${dok.year}`,
    buka: `Buka kembali Anggaran Kas ${bulan} ${dok.year}`,
    tolak: `Tolak Anggaran Kas ${bulan} ${dok.year}`,
  };

  return (
    <>
      {dok.hak.ajukan ? (
        <Tombol ragam="utama" disabled={ajukan.isPending} onClick={() => ajukan.mutate()}>
          Ajukan untuk persetujuan
        </Tombol>
      ) : null}
      {dok.hak.tutup ? (
        <Tombol ragam="utama" onClick={() => setModal('tutup')}>
          Tutup anggaran {bulan}
        </Tombol>
      ) : null}
      {dok.hak.bukaKembali ? <Tombol onClick={() => setModal('buka')}>Buka kembali</Tombol> : null}
      {dok.hak.setujui ? (
        <>
          <Tombol ragam="bahaya" onClick={() => setModal('tolak')}>
            Tolak
          </Tombol>
          <Tombol ragam="ok" disabled={setuju.isPending} onClick={() => setuju.mutate()}>
            Setujui
          </Tombol>
        </>
      ) : null}
      <Modal
        terbuka={modal !== null}
        judul={modal ? JUDUL[modal] : ''}
        onTutup={tutupModal}
        kaki={
          <>
            <Tombol onClick={tutupModal}>Batal</Tombol>
            <Tombol ragam="utama" disabled={kirim.isPending} onClick={simpan}>
              Simpan
            </Tombol>
          </>
        }
      >
        <div className="grid gap-3">
          {modal === 'tutup' ? (
            <>
              <p className="text-xs text-redup">
                Setelah ditutup, anggaran dan perbandingan realisasi bulan ini final dan terkunci.
                Hanya Direktur yang dapat membuka kembali (K-20).
              </p>
              <Bidang label="Catatan penutupan (opsional)" galat={galat ?? undefined}>
                {(prop) => (
                  <Isian
                    {...prop}
                    value={isi}
                    maxLength={500}
                    onChange={(e) => setIsi(e.currentTarget.value)}
                  />
                )}
              </Bidang>
            </>
          ) : (
            <Bidang
              label={
                modal === 'tolak' ? 'Alasan penolakan (wajib)' : 'Alasan membuka kembali (wajib)'
              }
              galat={galat ?? undefined}
            >
              {(prop) => (
                <IsianPanjang
                  {...prop}
                  rows={3}
                  placeholder="Tulis alasan…"
                  value={isi}
                  maxLength={1000}
                  onChange={(e) => {
                    setIsi(e.currentTarget.value);
                    setGalat(null);
                  }}
                />
              )}
            </Bidang>
          )}
        </div>
      </Modal>
    </>
  );
}
