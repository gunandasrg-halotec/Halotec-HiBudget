/**
 * Tombol transisi status pada kepala Anggaran Tahunan (API-17, FR-14j) — mockup `P.tahunan`:
 * "Ajukan untuk persetujuan" (US-28). Tombol tutup dan buka kembali menyusul (US-31, US-32);
 * keputusan setuju/tolak tahunan ada di Kotak Persetujuan (US-29, US-33).
 *
 * Tiap tombol hanya tampil bila `dok.hak` mengizinkan; API tetap memeriksa ulang.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GalatApi, ajukanAnggaranTahunan, type RingkasanAnggaranTahunan } from '../../api';
import { Tombol, useToast } from '../../komponen';

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

export function TombolTransisi({ year, dok }: { year: number; dok: RingkasanAnggaranTahunan }) {
  const klien = useQueryClient();
  const { tampilkan } = useToast();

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

  return (
    <>
      {dok.hak.ajukan ? (
        <Tombol ragam="utama" disabled={ajukan.isPending} onClick={() => ajukan.mutate()}>
          Ajukan untuk persetujuan
        </Tombol>
      ) : null}
    </>
  );
}
