/** Uji Salin dari tahun lalu (US-25, FR-12, API-16). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(isi = true): RingkasanAnggaranTahunan {
  return {
    id: 'd-1',
    year: 2027,
    version: 2,
    status: 'draf',
    statusTampil: 'draf',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: null,
    catatanBukaKembali: null,
    catatanTolak: null,
    hak: { isi, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Salin dari tahun lalu', () => {
  it('AMF memilih sumber, membaca peringatan, lalu menyalin', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    const salin = vi.spyOn(api, 'salinTahunLalu').mockResolvedValue({
      sumber: 'anggaran',
      dariTahun: 2026,
      akun: 42,
      baris: 600,
      total: '1.00',
      dilewati: ['6-69999'],
    });
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Salin dari tahun lalu' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Salin nilai awal dari 2026')).toBeInTheDocument();
    expect(within(dialog).getByText(/versi 2 akan/)).toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText('Sumber'), 'anggaran');
    expect(salin).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salin dan timpa' }));
    expect(salin).toHaveBeenCalledWith(2027, 'anggaran');
    expect(
      await screen.findByText(/Disalin dari anggaran 2026 — 42 akun; 1 akun tidak aktif/),
    ).toBeInTheDocument();
  });

  it('batal tidak menyalin', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    const salin = vi.spyOn(api, 'salinTahunLalu');
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Salin dari tahun lalu' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }),
    );
    expect(salin).not.toHaveBeenCalled();
  });

  it('staf dan dokumen terkunci tidak melihat tombol', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    gambarLayar('tahunan', profil({ peran: ['staff_mdn'], cakupan: 'medan' }));
    await screen.findByText('Versi 2');
    expect(screen.queryByRole('button', { name: 'Salin dari tahun lalu' })).not.toBeInTheDocument();
  });

  it('dokumen terkunci menyembunyikan tombol untuk AMF', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok(false));
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await screen.findByText('Versi 2');
    expect(screen.queryByRole('button', { name: 'Salin dari tahun lalu' })).not.toBeInTheDocument();
  });
});
