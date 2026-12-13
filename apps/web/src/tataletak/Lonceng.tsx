/**
 * Lonceng notifikasi dalam aplikasi (US-62, FR-28, API-37) — jalur cadangan bila surel gagal.
 *
 * Mockup v1.0 (`renderTop`) belum memuat lonceng; tombol ini mengikuti gaya kepala halaman
 * (cip, tombol kecil, kartu ber-bayangan) dan diletakkan tepat sebelum blok pengguna.
 * Jumlah belum dibaca diperbarui tiap 60 detik dan setiap jendela kembali difokuskan.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ambilLonceng,
  tandaiLoncengDibaca,
  tandaiSemuaLoncengDibaca,
  type ButirLonceng,
} from '../api';
import { gabung } from '../komponen';
import { pergiKe } from './rute';

export const KUNCI_LONCENG = ['lonceng'] as const;
const SELANG_MUAT_ULANG = 60_000;

/** Waktu singkat: "baru saja", "5 mnt lalu", "3 jam lalu", "2 hari lalu", lalu tanggal. */
export function waktuSingkat(iso: string, kini: Date = new Date()): string {
  const detik = Math.max(0, Math.floor((kini.getTime() - new Date(iso).getTime()) / 1000));
  if (detik < 60) return 'baru saja';
  const menit = Math.floor(detik / 60);
  if (menit < 60) return `${menit} mnt lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function IkonLonceng() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function Lonceng() {
  const klien = useQueryClient();
  const [buka, setBuka] = useState(false);
  const wadah = useRef<HTMLDivElement>(null);

  const { data } = useQuery({
    queryKey: KUNCI_LONCENG,
    queryFn: ambilLonceng,
    refetchInterval: SELANG_MUAT_ULANG,
    refetchOnWindowFocus: true,
  });
  const belum = data?.belumDibaca ?? 0;
  const butir = data?.butir ?? [];

  const segarkan = () => void klien.invalidateQueries({ queryKey: KUNCI_LONCENG });
  const tandai = useMutation({ mutationFn: tandaiLoncengDibaca, onSettled: segarkan });
  const tandaiSemua = useMutation({ mutationFn: tandaiSemuaLoncengDibaca, onSettled: segarkan });

  // Panel ditutup saat mengeklik di luar atau menekan Escape.
  useEffect(() => {
    if (!buka) return;
    const padaKlik = (e: MouseEvent) => {
      if (wadah.current && !wadah.current.contains(e.target as Node)) setBuka(false);
    };
    const padaTombol = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBuka(false);
    };
    document.addEventListener('mousedown', padaKlik);
    document.addEventListener('keydown', padaTombol);
    return () => {
      document.removeEventListener('mousedown', padaKlik);
      document.removeEventListener('keydown', padaTombol);
    };
  }, [buka]);

  function bukaButir(b: ButirLonceng) {
    if (!b.dibaca) tandai.mutate(b.id);
    setBuka(false);
    pergiKe(b.tautan);
  }

  const label = belum > 0 ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi';

  return (
    <div ref={wadah} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={buka}
        onClick={() => setBuka((b) => !b)}
        className={gabung(
          'relative grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-full border border-garis bg-kartu text-arang hover:bg-abu',
          buka && 'bg-abu',
        )}
      >
        <IkonLonceng />
        {belum > 0 ? (
          <span
            data-testid="lencana-lonceng"
            className="absolute -top-1 -right-1 min-w-[17px] rounded-full bg-merek px-1 text-center text-[10.5px] leading-[17px] font-bold text-white"
          >
            {belum > 99 ? '99+' : belum}
          </span>
        ) : null}
      </button>

      {buka ? (
        <div
          role="dialog"
          aria-label="Notifikasi"
          className="absolute top-[calc(100%+8px)] right-0 z-20 w-[360px] overflow-hidden rounded-kartu border border-garis bg-kartu shadow-kartu"
        >
          <div className="flex items-center gap-2 border-b border-garis2 px-3.5 py-2.5">
            <b className="text-[13px]">Notifikasi</b>
            <span className="flex-1" />
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-merek-tua hover:underline disabled:cursor-not-allowed disabled:opacity-45"
              disabled={belum === 0 || tandaiSemua.isPending}
              onClick={() => tandaiSemua.mutate()}
            >
              Tandai semua dibaca
            </button>
          </div>
          {butir.length === 0 ? (
            <div className="px-3.5 py-6 text-center text-xs text-redup">Belum ada notifikasi.</div>
          ) : (
            <ul className="m-0 max-h-[400px] list-none overflow-y-auto p-0">
              {butir.map((b) => (
                <li key={b.id} className="border-b border-garis2 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => bukaButir(b)}
                    className={gabung(
                      'flex w-full cursor-pointer items-start gap-2.5 border-0 px-3.5 py-2.5 text-left hover:bg-abu',
                      b.dibaca ? 'bg-kartu' : 'bg-merek-muda/50',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={gabung(
                        'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                        b.dibaca ? 'bg-transparent' : 'bg-merek',
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={gabung(
                          'block text-[13px]',
                          b.dibaca ? 'text-tinta' : 'font-semibold text-tinta',
                        )}
                      >
                        {b.perihal}
                        {b.dibaca ? null : <span className="sr-only"> (belum dibaca)</span>}
                      </span>
                      <span className="block text-xs text-redup">{waktuSingkat(b.dibuat)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
