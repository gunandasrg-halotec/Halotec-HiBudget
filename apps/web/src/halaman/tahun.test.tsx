/** Uji layar Tahun Anggaran (US-13, FR-01). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import type { DaftarTahun, ProfilSaya } from '../api';
import { bacaRupiah } from './HalamanTahunAnggaran';

function profil(sisa: Partial<ProfilSaya>): ProfilSaya {
  return {
    id: 'p-1',
    email: 'x@halotec.co.id',
    nama: 'Uji',
    peran: ['gaf'],
    cakupan: 'all',
    super: false,
    ...sisa,
  };
}

const DAFTAR: DaftarTahun = {
  aktif: 2027,
  daftar: [
    {
      id: 't-27',
      year: 2027,
      status: 'penyusunan',
      openingCash: '1500000.00',
      aktif: true,
      versiBerlaku: null,
    },
    {
      id: 't-26',
      year: 2026,
      status: 'berlaku',
      openingCash: '0.00',
      aktif: false,
      versiBerlaku: 1,
    },
  ],
};

async function gambar(p: ProfilSaya) {
  window.location.hash = '#/tahun';
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(p);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({ jumlahMenungguSaya: 0, dokumen: [] });
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilTahunAnggaran').mockResolvedValue(DAFTAR);
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <App />
    </QueryClientProvider>,
  );
  return screen.findByText('2027');
}

beforeEach(() => vi.restoreAllMocks());
afterEach(() => {
  window.location.hash = '';
});

describe('layar Tahun Anggaran', () => {
  it('menampilkan tahun, status, versi berlaku, dan saldo kas awal', async () => {
    await gambar(profil({}));
    const baris27 = screen.getByText('2027').closest('tr')!;
    expect(within(baris27).getByText('Penyusunan')).toBeInTheDocument();
    expect(within(baris27).getByText(/Tahun anggaran aktif/)).toBeInTheDocument();
    expect(within(baris27).getByText(/Rp 1\.500\.000/)).toBeInTheDocument();
    const baris26 = screen.getByText('2026').closest('tr')!;
    expect(within(baris26).getByText('Berlaku')).toBeInTheDocument();
    expect(within(baris26).getByText('v1')).toBeInTheDocument();
  });

  it('GAF Manajer membuat tahun berikutnya', async () => {
    await gambar(profil({}));
    const buat = vi.spyOn(api, 'buatTahunAnggaran').mockResolvedValue({
      ...DAFTAR.daftar[0]!,
      id: 't-28',
      year: 2028,
    });
    await userEvent.click(screen.getByRole('button', { name: '+ Buat tahun anggaran' }));
    expect(screen.getByLabelText('Tahun')).toHaveValue('2028');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(buat).toHaveBeenCalledWith(2028, '0');
  });

  it('mengubah saldo kas awal dengan pemisah ribuan', async () => {
    await gambar(profil({}));
    const ubah = vi
      .spyOn(api, 'ubahSaldoKasAwal')
      .mockResolvedValue({ ...DAFTAR.daftar[0]!, openingCash: '2000000.00' });
    const baris27 = screen.getByText('2027').closest('tr')!;
    await userEvent.click(within(baris27).getByRole('button', { name: 'Ubah saldo kas awal' }));
    const isian = screen.getByLabelText('Saldo kas awal Januari (Rp)');
    await userEvent.clear(isian);
    await userEvent.type(isian, '2.000.000');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(ubah).toHaveBeenCalledWith(2027, '2000000');
  });

  it('Admin dan Direktur juga dapat membuat tahun', async () => {
    await gambar(profil({ peran: ['dir'], super: true }));
    expect(screen.getByRole('button', { name: '+ Buat tahun anggaran' })).toBeInTheDocument();
  });
});

describe('bacaRupiah', () => {
  it('menerima pemisah ribuan dan koma desimal', () => {
    expect(bacaRupiah('Rp 1.500.000,50')).toBe('1500000.50');
    expect(bacaRupiah('')).toBe('0');
    expect(bacaRupiah('abc')).toBeNull();
  });
});
