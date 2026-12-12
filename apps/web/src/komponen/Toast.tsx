/**
 * Pesan singkat (toast) — mengikuti `#toast` pada mockup v1.0.
 * Penyedia sederhana: `useToast().tampilkan('...')` menampilkan pesan di kanan bawah.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

interface Pesan {
  id: number;
  teks: string;
}

interface IsiToast {
  tampilkan: (teks: string, jedaMs?: number) => void;
}

const KonteksToast = createContext<IsiToast | null>(null);

export function PenyediaToast({ children }: { children: ReactNode }) {
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const urutan = useRef(0);

  const tampilkan = useCallback((teks: string, jedaMs = 4000) => {
    const id = ++urutan.current;
    setPesan((lama) => [...lama, { id, teks }]);
    setTimeout(() => setPesan((lama) => lama.filter((p) => p.id !== id)), jedaMs);
  }, []);

  const nilai = useMemo(() => ({ tampilkan }), [tampilkan]);

  return (
    <KonteksToast.Provider value={nilai}>
      {children}
      <div aria-live="polite" className="fixed right-4.5 bottom-4.5 z-50 grid gap-2">
        {pesan.map((p) => (
          <div
            key={p.id}
            className="max-w-[380px] rounded-[9px] bg-[#1f2a27] px-3.5 py-2.5 text-white shadow-kartu"
          >
            {p.teks}
          </div>
        ))}
      </div>
    </KonteksToast.Provider>
  );
}

export function useToast(): IsiToast {
  const isi = useContext(KonteksToast);
  if (!isi) throw new Error('useToast harus dipakai di dalam <PenyediaToast>.');
  return isi;
}
