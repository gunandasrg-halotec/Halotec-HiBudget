/** Uji mode presentasi Anggaran Tahunan (US-26). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

const dok: RingkasanAnggaranTahunan = {
  id: 'd-1',
  year: 2027,
  version: 1,
  status: 'berlaku',
  statusTampil: 'berlaku',
  persetujuan: { gaf: null, dir: null },
  diajukan: null,
  ditutup: null,
  catatanBukaKembali: null,
  catatanTolak: null,
  hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
  cakupan: 'all',
};

afterEach(() => vi.restoreAllMocks());

async function masuk() {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  gambarLayar('tahunan', profil({ peran: ['dir'] }));
  await userEvent.click(await screen.findByRole('button', { name: '⛶ Mode presentasi' }));
  return screen.getByRole('region', { name: 'Mode presentasi' });
}

describe('Mode presentasi', () => {
  it('menampilkan bilah judul, versi, status, pemindah tab, dan isi tab', async () => {
    const layar = await masuk();
    expect(within(layar).getByText('Anggaran Tahunan 2027 — Laba Rugi')).toBeInTheDocument();
    expect(within(layar).getByText('Versi 1')).toBeInTheDocument();
    expect(await within(layar).findByText('LABA (RUGI) KOTOR')).toBeInTheDocument();
    // Navigasi aplikasi tidak tampil.
    expect(
      screen.queryByRole('heading', { name: 'Anggaran Tahunan 2027' }),
    ).not.toBeInTheDocument();
  });

  it('pemindah tab berfungsi di dalam mode presentasi', async () => {
    const layar = await masuk();
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue({
      tahun: 2027,
      dokumen: null,
      item: [],
      total: '0.00',
    });
    await userEvent.click(within(layar).getByRole('tab', { name: 'CAPEX' }));
    expect(within(layar).getByText('Anggaran Tahunan 2027 — CAPEX')).toBeInTheDocument();
    expect(await within(layar).findByText('TOTAL CAPEX')).toBeInTheDocument();
  });

  it('Esc dan tombol Keluar kembali ke layar biasa', async () => {
    await masuk();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Mode presentasi' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Anggaran Tahunan 2027' })).toBeInTheDocument();
    const layar = await masuk();
    await userEvent.click(within(layar).getByRole('button', { name: '✕ Keluar (Esc)' }));
    expect(screen.queryByRole('region', { name: 'Mode presentasi' })).not.toBeInTheDocument();
  });
});
