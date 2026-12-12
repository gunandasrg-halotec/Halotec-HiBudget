/** Uji layar Proyek & Kategori (US-15, FR-03, FR-04, K-16). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanProyek } from '../api';
import { gambarLayar, profil } from './uji-bantu';

const P1: RingkasanProyek = {
  id: 'pr-1',
  code: 'P-27-01',
  name: 'Autogate Terminal K',
  startYear: 2027,
  jurnalProductName: null,
  akun: { id: 'a-1', code: '4-40100', name: 'Pendapatan Jasa' },
  category: 'leads',
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, 'ambilProyek').mockResolvedValue({ tahun: 2027, proyek: [P1] });
  vi.spyOn(api, 'ambilAkun').mockResolvedValue({
    sinkronTerakhir: null,
    akun: [
      {
        id: 'a-1',
        code: '4-40100',
        name: 'Pendapatan Jasa',
        type: 'revenue',
        kelompok: null,
        location: 'bersama',
        isActive: true,
        belumDianggarkan: false,
      },
    ],
  });
});
afterEach(() => {
  window.location.hash = '';
});

describe('layar Proyek & Kategori', () => {
  it('menandai proyek yang belum ada di Jurnal', async () => {
    gambarLayar('proyek', profil());
    const baris = (await screen.findByText('Autogate Terminal K')).closest('tr')!;
    expect(within(baris).getByText('belum ada di Jurnal')).toBeInTheDocument();
    expect(within(baris).getByText('4-40100')).toBeInTheDocument();
  });

  it('AMF memindahkan kategori', async () => {
    gambarLayar('proyek', profil());
    const ubah = vi
      .spyOn(api, 'ubahKategoriProyek')
      .mockResolvedValue({ ...P1, category: 'contracted' });
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Kategori P-27-01' }),
      'contracted',
    );
    expect(ubah).toHaveBeenCalledWith('pr-1', 2027, 'contracted');
  });

  it('AMF menambah proyek', async () => {
    gambarLayar('proyek', profil());
    const tambah = vi
      .spyOn(api, 'tambahProyek')
      .mockResolvedValue({ ...P1, id: 'pr-2', code: 'P-27-02' });
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    await userEvent.type(screen.getByLabelText('Nama proyek'), 'OOG Patimban');
    await userEvent.selectOptions(screen.getByLabelText('Kategori pendapatan 2027'), 'committed');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith({
      name: 'OOG Patimban',
      category: 'committed',
      revenueAccountId: 'a-1',
      jurnalProductName: '',
      year: 2027,
    });
  });

  it('GAF Manajer hanya melihat; kategori terkunci', async () => {
    gambarLayar('proyek', profil({ peran: ['gaf'] }));
    expect(await screen.findByRole('combobox', { name: 'Kategori P-27-01' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '+ Tambah proyek' })).not.toBeInTheDocument();
    expect(screen.getByText(/hanya oleh Asisten Manajer Finance/)).toBeInTheDocument();
  });

  it('terkunci bila tahun anggaran sedang diajukan', async () => {
    gambarLayar('proyek', profil(), 'diajukan');
    expect(await screen.findByRole('combobox', { name: 'Kategori P-27-01' })).toBeDisabled();
  });
});
