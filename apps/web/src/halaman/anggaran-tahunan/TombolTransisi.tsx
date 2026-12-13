/**
 * Tombol transisi status pada kepala Anggaran Tahunan (API-17, FR-14j) — mockup `P.tahunan`:
 * "Ajukan untuk persetujuan" (US-28) dan "Tutup anggaran tahunan" (US-31, FR-23c, K-24,
 * mockup `closeAnnual`). Tombol buka kembali menyusul (US-32); keputusan setuju/tolak
 * tahunan ada di Kotak Persetujuan (US-29, US-33).
 *
 * Tiap tombol hanya tampil bila `dok.hak` mengizinkan; API tetap memeriksa ulang.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GalatApi,
  ajukanAnggaranTahunan,
  tutupAnggaranTahunan,
  type RingkasanAnggaranTahunan,
} from '../../api';
import { Bidang, Isian, Modal, Tombol, useToast } from '../../komponen';

/** Sama dengan batas API (`CATATAN_TUTUP_MAKSIMUM`). */
const CATATAN_MAKSIMUM = 500;

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

export function TombolTransisi({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();
  const [tutupTerbuka, setTutupTerbuka] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [galatTutup, setGalatTutup] = useState<string | null>(null);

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
    </>
  );
}
