/**
 * Sesi pengguna (US-06). Sumbernya `GET /me` (API-03); token tidak pernah disentuh
 * JavaScript karena cookienya `httpOnly` (SRS-S02).
 *
 * Saat sesi akses berakhir, pemanggil API (`panggil`) mencoba `POST /auth/refresh`
 * sekali sebelum pengguna diminta masuk kembali; bila gagal, sesi di sini dikosongkan
 * sehingga layar Masuk tampil.
 */
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  GalatApi,
  ambilSaya,
  keluar as keluarApi,
  masuk as masukApi,
  padaSesiBerakhir,
} from '../api';
import type { ProfilSaya } from '../api';

interface IsiSesi {
  pengguna: ProfilSaya | null;
  memuat: boolean;
  masuk: (email: string, kataSandi: string) => Promise<void>;
  keluar: () => Promise<void>;
}

const KonteksSesi = createContext<IsiSesi | null>(null);

async function ambilSesi(): Promise<ProfilSaya | null> {
  try {
    return await ambilSaya();
  } catch (galat) {
    // Pembaruan sesi sudah dicoba oleh `panggil`; 401 di sini berarti belum masuk.
    if (galat instanceof GalatApi && galat.status === 401) return null;
    throw galat;
  }
}

export function PenyediaSesi({ children }: { children: ReactNode }) {
  const klien = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: ['saya'],
    queryFn: ambilSesi,
    retry: false,
    staleTime: 5 * 60_000,
  });

  // Sesi tak dapat diperbarui (penyegar kedaluwarsa/dicabut): tampilkan layar Masuk.
  useEffect(
    () =>
      padaSesiBerakhir(() => {
        if (klien.getQueryData(['saya'])) klien.setQueryData(['saya'], null);
      }),
    [klien],
  );

  const mutasiMasuk = useMutation({
    mutationFn: ({ email, kataSandi }: { email: string; kataSandi: string }) =>
      masukApi(email, kataSandi),
    onSuccess: (profil) => klien.setQueryData(['saya'], profil),
  });

  const mutasiKeluar = useMutation({
    mutationFn: keluarApi,
    onSuccess: () => {
      klien.setQueryData(['saya'], null);
      void klien.invalidateQueries();
    },
  });

  const masuk = useCallback(
    async (email: string, kataSandi: string) => {
      await mutasiMasuk.mutateAsync({ email, kataSandi });
    },
    [mutasiMasuk],
  );

  const keluar = useCallback(async () => {
    await mutasiKeluar.mutateAsync();
  }, [mutasiKeluar]);

  const nilai = useMemo<IsiSesi>(
    () => ({ pengguna: data ?? null, memuat: isPending, masuk, keluar }),
    [data, isPending, masuk, keluar],
  );

  return <KonteksSesi.Provider value={nilai}>{children}</KonteksSesi.Provider>;
}

export function useSesi(): IsiSesi {
  const isi = useContext(KonteksSesi);
  if (!isi) throw new Error('useSesi harus dipakai di dalam <PenyediaSesi>.');
  return isi;
}

/** Sesi pengguna yang pasti ada; dipakai di dalam kerangka setelah masuk. */
export function usePenggunaMasuk(): ProfilSaya {
  const { pengguna } = useSesi();
  if (!pengguna) throw new Error('Kerangka hanya digambar setelah pengguna masuk.');
  return pengguna;
}

/** Inisial untuk avatar, contoh: "Rina Sari" → "RS". */
export function inisial(nama: string): string {
  return nama
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .trim()
    .split(/\s+/)
    .map((kata) => kata[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
