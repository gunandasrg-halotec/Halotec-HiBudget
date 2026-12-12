/** Pembantu uji layar Sprint 2: profil, tiruan API dasar, dan penggambaran App. */
import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import type { ProfilSaya } from '../api';

export function profil(sisa: Partial<ProfilSaya> = {}): ProfilSaya {
  return {
    id: 'p-uji',
    email: 'uji@halotec.co.id',
    nama: 'Pengguna Uji',
    peran: ['amf'],
    cakupan: 'all',
    super: false,
    ...sisa,
  };
}

/** Menggambar App pada jalur `#/<kunci>` dengan sesi, kesehatan, dan tahun 2027 tiruan. */
export function gambarLayar(
  kunci: string,
  p: ProfilSaya,
  status: api.RingkasanTahun['status'] = 'penyusunan',
) {
  window.location.hash = `#/${kunci}`;
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(p);
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilTahunAnggaran').mockResolvedValue({
    aktif: 2027,
    daftar: [
      { id: 't-27', year: 2027, status, openingCash: '0.00', aktif: true, versiBerlaku: null },
    ],
  });
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <App />
    </QueryClientProvider>,
  );
}
