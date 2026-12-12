/**
 * Sesi pengguna sementara (US-05).
 *
 * Masuk yang sesungguhnya dibangun pada US-06; sampai itu ada, kerangka memakai
 * pengguna contoh yang perannya dapat diganti dari kepala halaman, agar
 * "menu mengikuti hak akses" dapat diperlihatkan dan diuji. Begitu US-06 selesai,
 * penyedia ini diisi dari `GET /api/v1/saya`.
 */
import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { NAMA_PERAN, type KodeCakupan, type KodePeran } from '@hibudget/shared';

export interface PenggunaSesi {
  nama: string;
  peran: KodePeran;
  cakupan: KodeCakupan;
}

interface IsiSesi {
  pengguna: PenggunaSesi;
  /** Sementara, sampai US-06: mengganti peran yang sedang diperagakan. */
  gantiPeran: (peran: KodePeran) => void;
}

const KonteksSesi = createContext<IsiSesi | null>(null);

export function PenyediaSesi({
  children,
  peranAwal = 'dir',
}: {
  children: ReactNode;
  peranAwal?: KodePeran;
}) {
  const [peran, setPeran] = useState<KodePeran>(peranAwal);

  const nilai = useMemo<IsiSesi>(
    () => ({
      pengguna: {
        nama: `${NAMA_PERAN[peran]} (contoh)`,
        peran,
        cakupan: peran === 'staff_mdn' ? 'medan' : peran === 'staff_jkt' ? 'jakarta' : 'all',
      },
      gantiPeran: setPeran,
    }),
    [peran],
  );

  return <KonteksSesi.Provider value={nilai}>{children}</KonteksSesi.Provider>;
}

export function useSesi(): IsiSesi {
  const isi = useContext(KonteksSesi);
  if (!isi) throw new Error('useSesi harus dipakai di dalam <PenyediaSesi>.');
  return isi;
}

/** Inisial untuk avatar, contoh: "Asisten Manajer Finance" → "AM". */
export function inisial(nama: string): string {
  return nama
    .replace(/\s*\(contoh\)\s*/, '')
    .split(' ')
    .map((kata) => kata[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
