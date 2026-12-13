/** US-60 — tombol Ekspor PDF/Excel untuk layar laporan (FR-42, API-31). */
import { useMutation } from '@tanstack/react-query';
import { ambilBerkasLaporan, GalatApi } from '../api';
import { Tombol, useToast } from '../komponen';

export interface PropTombolEkspor {
  jalur: 'budget-vs-actual' | 'revenue' | 'cash-weekly';
  /** Parameter yang sama dengan titik akhir JSON, mis. `year=2027&from=1&to=3`. */
  kueri: string;
  nonaktif?: boolean;
}

export function TombolEksporLaporan({ jalur, kueri, nonaktif }: PropTombolEkspor) {
  const { tampilkan } = useToast();
  const unduh = useMutation({
    mutationFn: async (format: 'pdf' | 'xlsx') => {
      const { blob, nama } = await ambilBerkasLaporan(jalur, kueri, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    onError: (e) => tampilkan(e instanceof GalatApi ? e.message : 'Ekspor gagal.'),
  });
  const mati = nonaktif || unduh.isPending;
  return (
    <>
      <Tombol disabled={mati} onClick={() => unduh.mutate('pdf')}>
        Ekspor PDF
      </Tombol>
      <Tombol disabled={mati} onClick={() => unduh.mutate('xlsx')}>
        Ekspor Excel
      </Tombol>
    </>
  );
}
