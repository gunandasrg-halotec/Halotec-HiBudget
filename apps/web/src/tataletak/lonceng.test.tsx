/** Uji lonceng notifikasi dalam aplikasi (US-62, FR-28, API-37). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as api from '../api';
import type { ButirLonceng, DaftarLonceng } from '../api';
import { Lonceng, waktuSingkat } from './Lonceng';

const KINI = Date.now();

function butir(sisa: Partial<ButirLonceng> = {}): ButirLonceng {
  return {
    id: 'n-1',
    peristiwa: 'diajukan',
    docType: 'annual',
    docId: 'd-1',
    perihal: 'Anggaran Tahunan 2027 versi 1 diajukan — menunggu persetujuan Anda',
    tautan: 'setuju',
    dibuat: new Date(KINI - 5 * 60_000).toISOString(),
    dibaca: null,
    ...sisa,
  };
}

const DAFTAR: DaftarLonceng = {
  belumDibaca: 1,
  butir: [
    butir(),
    butir({
      id: 'n-2',
      peristiwa: 'ditolak',
      perihal: 'Anggaran Tahunan 2026 versi 2 ditolak',
      tautan: 'tahunan',
      dibuat: new Date(KINI - 3 * 3600_000).toISOString(),
      dibaca: new Date(KINI - 3600_000).toISOString(),
    }),
  ],
};

function gambar() {
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={klien}>
      <Lonceng />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.location.hash = '#/dasbor';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Lonceng', () => {
  it('menampilkan jumlah belum dibaca pada lencana', async () => {
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue(DAFTAR);
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    gambar();
    expect(
      await screen.findByRole('button', { name: 'Notifikasi, 1 belum dibaca' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('lencana-lonceng')).toHaveTextContent('1');
  });

  it('tanpa notifikasi belum dibaca, lencana tidak tampil', async () => {
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    gambar();
    await waitFor(() => expect(api.ambilLonceng).toHaveBeenCalled());
    expect(screen.queryByTestId('lencana-lonceng')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Notifikasi' }));
    expect(screen.getByText('Belum ada notifikasi.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tandai semua dibaca' })).toBeDisabled();
  });

  it('membuka daftar notifikasi dengan perihal dan waktu singkat', async () => {
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue(DAFTAR);
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    gambar();
    await userEvent.click(await screen.findByRole('button', { name: /belum dibaca/ }));
    const panel = screen.getByRole('dialog', { name: 'Notifikasi' });
    const tombol = within(panel).getAllByRole('button', { name: /Anggaran Tahunan/ });
    expect(tombol).toHaveLength(2);
    expect(tombol[0]).toHaveTextContent('(belum dibaca)');
    expect(tombol[0]).toHaveTextContent('5 mnt lalu');
    expect(tombol[1]).not.toHaveTextContent('(belum dibaca)');
    expect(tombol[1]).toHaveTextContent('3 jam lalu');
  });

  it('mengeklik butir menandainya dibaca lalu membuka dokumennya', async () => {
    const ambil = vi
      .spyOn(api, 'ambilLonceng')
      .mockResolvedValueOnce(DAFTAR)
      .mockResolvedValue({ belumDibaca: 0, butir: DAFTAR.butir });
    const tandai = vi
      .spyOn(api, 'tandaiLoncengDibaca')
      .mockResolvedValue({ ...DAFTAR.butir[0]!, dibaca: new Date().toISOString() });
    gambar();
    await userEvent.click(await screen.findByRole('button', { name: /belum dibaca/ }));
    await userEvent.click(screen.getByRole('button', { name: /diajukan — menunggu/ }));

    expect(tandai).toHaveBeenCalledWith('n-1', expect.anything());
    expect(window.location.hash).toBe('#/setuju');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(ambil).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('lencana-lonceng')).not.toBeInTheDocument());
  });

  it('butir yang sudah dibaca tidak ditandai ulang', async () => {
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue(DAFTAR);
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    const tandai = vi.spyOn(api, 'tandaiLoncengDibaca');
    gambar();
    await userEvent.click(await screen.findByRole('button', { name: /belum dibaca/ }));
    await userEvent.click(screen.getByRole('button', { name: /2026 versi 2 ditolak/ }));
    expect(tandai).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/tahunan');
  });

  it('"Tandai semua dibaca" memanggil API lalu memuat ulang jumlahnya', async () => {
    vi.spyOn(api, 'ambilLonceng')
      .mockResolvedValueOnce(DAFTAR)
      .mockResolvedValue({ belumDibaca: 0, butir: DAFTAR.butir });
    const semua = vi.spyOn(api, 'tandaiSemuaLoncengDibaca').mockResolvedValue({ ditandai: 1 });
    gambar();
    await userEvent.click(await screen.findByRole('button', { name: /belum dibaca/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tandai semua dibaca' }));
    expect(semua).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId('lencana-lonceng')).not.toBeInTheDocument());
  });

  it('Escape menutup panel', async () => {
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue(DAFTAR);
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    gambar();
    await userEvent.click(await screen.findByRole('button', { name: /belum dibaca/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('waktuSingkat', () => {
  const kini = new Date('2027-03-10T12:00:00Z');
  it.each([
    ['2027-03-10T11:59:30Z', 'baru saja'],
    ['2027-03-10T11:45:00Z', '15 mnt lalu'],
    ['2027-03-10T07:00:00Z', '5 jam lalu'],
    ['2027-03-08T12:00:00Z', '2 hari lalu'],
  ])('%s → %s', (iso, hasil) => {
    expect(waktuSingkat(iso, kini)).toBe(hasil);
  });

  it('lebih dari seminggu memakai tanggal', () => {
    expect(waktuSingkat('2027-01-02T12:00:00Z', kini)).toMatch(/2027/);
  });
});
