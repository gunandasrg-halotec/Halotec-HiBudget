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

const deretNol = (): api.DeretLabaRugi => ({
  bulan: Array.from({ length: 12 }, () => '0.00'),
  total: '0.00',
});

export function labaRugiKosong(sisa: Partial<api.LabaRugi> = {}): api.LabaRugi {
  return {
    tahun: 2027,
    dokumen: { id: 'd-1', version: 1, status: 'draf' },
    pendapatan: { akun: [], total: deretNol() },
    hpp: { kelompok: [], total: deretNol() },
    opex: { kelompok: [], total: deretNol() },
    lain: { kelompok: [], pendapatanLain: deretNol(), bebanLain: deretNol() },
    labaKotor: deretNol(),
    labaOperasional: deretNol(),
    labaSebelumPajak: deretNol(),
    capex: deretNol(),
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
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  // Lencana menu dan Kotak Persetujuan (US-33); uji kotak menirukannya sendiri.
  if (!vi.isMockFunction(api.ambilKotakPersetujuan)) {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
  }
  // Riwayat keputusan di rincian Kotak Persetujuan (US-34); uji riwayat menirukannya sendiri.
  if (!vi.isMockFunction(api.ambilRiwayatPersetujuan)) {
    vi.spyOn(api, 'ambilRiwayatPersetujuan').mockResolvedValue([]);
  }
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
  // Tab Laba Rugi tampil lebih dulu di Anggaran Tahunan; beri laba rugi kosong bila uji tidak
  // menirukannya sendiri.
  if (!vi.isMockFunction(api.ambilLabaRugi)) {
    vi.spyOn(api, 'ambilLabaRugi').mockResolvedValue(labaRugiKosong());
  }
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <App />
    </QueryClientProvider>,
  );
}
