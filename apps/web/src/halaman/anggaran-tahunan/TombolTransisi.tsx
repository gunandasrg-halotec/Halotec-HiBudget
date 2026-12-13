/**
 * Tombol transisi status pada kepala Anggaran Tahunan (API-17, FR-14j) — mockup `P.tahunan`:
 * "Ajukan untuk persetujuan" (US-28) dan "Tutup anggaran tahunan" (US-31, FR-23c, K-24,
 * mockup `closeAnnual`), dan "Buka kembali" khusus Direktur dengan alasan wajib (US-32,
 * FR-14j, K-24, mockup `reopenAnnual`). Keputusan setuju/tolak tahunan ada di Kotak
 * Persetujuan (US-29, US-33).
 *
 * Tiap tombol hanya tampil bila `dok.hak` mengizinkan; API tetap memeriksa ulang.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GalatApi,
  ajukanAnggaranTahunan,
  bukaKembaliAnggaranTahunan,
  tutupAnggaranTahunan,
  type RingkasanAnggaranTahunan,
} from '../../api';
import { Bidang, Isian, IsianPanjang, Modal, Tombol, useToast } from '../../komponen';

/** Sama dengan batas API (`CATATAN_TUTUP_MAKSIMUM`). */
const CATATAN_MAKSIMUM = 500;
/** Sama dengan batas API (`ALASAN_MAKSIMUM`). */
const ALASAN_MAKSIMUM = 1000;

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

export function TombolTransisi({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [tutupTerbuka, setTutupTerbuka] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [galatTutup, setGalatTutup] = useState<string | null>(null);
  const [bukaTerbuka, setBukaTerbuka] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [galatBuka, setGalatBuka] = useState<string | null>(null);

  const segarkan = (baru: RingkasanAnggaranTahunan) => {
    klien.setQueryData(['anggaran-tahunan', year], baru);
    void klien.invalidateQueries({ queryKey: ['anggaran-tahunan'] });
    void klien.invalidateQueries({ queryKey: ['tahun-anggaran'] });
  };

  const ajukan = useMutation({
    mutationFn: () => ajukanAnggaranTahunan(year),
    onSuccess: (baru) => {
      segarkan(baru);
      tampilkan('Diajukan ke GAF Manajer (tahap 1)');
    },
    onError: (e) => tampilkan(pesanGalat(e)),
  });

  const batalTutup = () => {
    setTutupTerbuka(false);
    setCatatan('');
    setGalatTutup(null);
  };

  const tutup = useMutation({
    mutationFn: () => tutupAnggaranTahunan(year, catatan.trim() || null),
    onSuccess: (baru) => {
      segarkan(baru);
      batalTutup();
      tampilkan(`Anggaran Tahunan ${year} ditutup dan terkunci`);
    },
    onError: (e) => setGalatTutup(pesanGalat(e)),
  });

  const batalBuka = () => {
    setBukaTerbuka(false);
    setAlasan('');
    setGalatBuka(null);
  };

  const bukaKembali = useMutation({
    mutationFn: (isi: string) => bukaKembaliAnggaranTahunan(year, isi),
    onSuccess: (baru) => {
      segarkan(baru);
      batalBuka();
      tampilkan(`Anggaran Tahunan ${year} dibuka kembali`);
    },
    onError: (e) => setGalatBuka(pesanGalat(e)),
  });

  const simpanBuka = () => {
    const isi = alasan.trim();
    if (!isi) {
      setGalatBuka('Alasan wajib diisi');
      tampilkan('Alasan wajib diisi');
      return;
    }
    bukaKembali.mutate(isi);
  };

  return (
    <>
      {dok.hak.ajukan ? (
        <Tombol ragam="utama" disabled={ajukan.isPending} onClick={() => ajukan.mutate()}>
          Ajukan untuk persetujuan
        </Tombol>
      ) : null}
      {dok.hak.tutup ? (
        <>
          <Tombol ragam="utama" onClick={() => setTutupTerbuka(true)}>
            Tutup anggaran tahunan
          </Tombol>
          <Modal
            terbuka={tutupTerbuka}
            judul={`Tutup Anggaran Tahunan ${year}`}
            onTutup={batalTutup}
            kaki={
              <>
                <Tombol onClick={batalTutup}>Batal</Tombol>
                <Tombol ragam="utama" disabled={tutup.isPending} onClick={() => tutup.mutate()}>
                  Simpan
                </Tombol>
              </>
            }
          >
            <div className="grid gap-3">
              <p className="text-xs text-redup">
                Setelah ditutup, nilai anggaran tahunan dan perbandingan realisasinya terkunci.
                Hanya Direktur yang dapat membuka kembali (K-24).
              </p>
              <Bidang label="Catatan penutupan (opsional)" galat={galatTutup ?? undefined}>
                {(prop) => (
                  <Isian
                    {...prop}
                    value={catatan}
                    maxLength={CATATAN_MAKSIMUM}
                    onChange={(e) => setCatatan(e.currentTarget.value)}
                  />
                )}
              </Bidang>
            </div>
          </Modal>
        </>
      ) : null}
      {dok.hak.bukaKembali ? (
        <>
          <Tombol onClick={() => setBukaTerbuka(true)}>Buka kembali</Tombol>
          <Modal
            terbuka={bukaTerbuka}
            judul={`Buka kembali Anggaran Tahunan ${year}`}
            onTutup={batalBuka}
            kaki={
              <>
                <Tombol onClick={batalBuka}>Batal</Tombol>
                <Tombol ragam="utama" disabled={bukaKembali.isPending} onClick={simpanBuka}>
                  Simpan
                </Tombol>
              </>
            }
          >
            <div className="grid gap-3">
              <Bidang label="Alasan membuka kembali (wajib)" galat={galatBuka ?? undefined}>
                {(prop) => (
                  <IsianPanjang
                    {...prop}
                    rows={3}
                    placeholder="Tulis alasan…"
                    value={alasan}
                    maxLength={ALASAN_MAKSIMUM}
                    onChange={(e) => {
                      setAlasan(e.currentTarget.value);
                      setGalatBuka(null);
                    }}
                  />
                )}
              </Bidang>
              <p className="text-xs text-redup">
                Dokumen kembali berstatus Berlaku dan dapat disesuaikan Asisten Manajer Finance.
              </p>
            </div>
          </Modal>
        </>
      ) : null}
    </>
  );
}
