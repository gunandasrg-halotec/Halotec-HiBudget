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
  bulan: Array.from({ length: 12 }, (_, i) => (i === 6 ? '400000000.00' : '0.00')),
  nilai: '400000000.00',
};

const RINGKASAN: api.RingkasanKategori[] = [
  {
    category: 'carry_over',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
    belumDirinci: '0.00',
    anggaranKategori: '0.00',
  },
  {
    category: 'contracted',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
    belumDirinci: '1000000000.00',
    anggaranKategori: '1000000000.00',
  },
  {
    category: 'committed',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
    belumDirinci: '0.00',
    anggaranKategori: '0.00',
  },
  {
    category: 'leads',
    jumlahProyek: 1,
    nilaiProyek: '400000000.00',
    belumDirinci: '400000000.00',
    anggaranKategori: '800000000.00',
  },
];

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, 'ambilProyek').mockResolvedValue({
    tahun: 2027,
    proyek: [P1],
    ringkasan: RINGKASAN,
  });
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
    await userEvent.selectOptions(screen.getByLabelText('Kategori penjualan 2027'), 'committed');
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

  it('GAF Manajer dapat mengubah nilai proyek tetapi tidak kategori (US-86)', async () => {
    gambarLayar('proyek', profil({ peran: ['gaf'] }));
    expect(await screen.findByRole('button', { name: 'Nilai proyek P-27-01' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Kategori P-27-01' })).toBeDisabled();
  });

  it('peran tanpa hak nilai proyek hanya melihat angkanya (US-86)', async () => {
    gambarLayar('proyek', profil({ peran: ['ama'] }));
    await screen.findByRole('combobox', { name: 'Kategori P-27-01' });
    expect(screen.queryByRole('button', { name: 'Nilai proyek P-27-01' })).not.toBeInTheDocument();
  });

  it('terkunci bila tahun anggaran sedang diajukan', async () => {
    gambarLayar('proyek', profil(), 'diajukan');
    expect(await screen.findByRole('combobox', { name: 'Kategori P-27-01' })).toBeDisabled();
  });

  it('menampilkan ringkasan per kategori dan nilai proyek (US-16)', async () => {
    gambarLayar('proyek', profil());
    const ringkas = await screen.findByRole('table', { name: 'Ringkasan per kategori' });
    const leads = within(ringkas).getByText('Leads').closest('tr')!;
    expect(within(leads).getByText('1 proyek')).toBeInTheDocument();
    expect(within(leads).getAllByText('400.000.000')).toHaveLength(2);
    expect(within(leads).getByText('800.000.000')).toBeInTheDocument();
    const total = within(ringkas)
      .getByText(/TOTAL TARGET PENJUALAN/)
      .closest('tr')!;
    expect(within(total).getByText('1.800.000.000')).toBeInTheDocument();
  });

  it('istilah lama "Nilai anggaran" tidak muncul (US-84, K-51)', async () => {
    gambarLayar('proyek', profil());
    await screen.findByRole('button', { name: 'Nilai proyek P-27-01' });
    expect(document.body.textContent).not.toContain('Nilai anggaran');
    expect(screen.getByText('Nilai proyek 2027')).toBeInTheDocument();
  });

  it('AMF mengisi nilai proyek per bulan (US-16)', async () => {
    gambarLayar('proyek', profil());
    const isi = vi.spyOn(api, 'isiNilaiProyek').mockResolvedValue({ ...P1, nilai: '450000000.00' });
    await userEvent.click(await screen.findByRole('button', { name: 'Nilai proyek P-27-01' }));
    const dialog = screen.getByRole('dialog');
    const jan = within(dialog).getByLabelText('Januari');
    await userEvent.clear(jan);
    await userEvent.type(jan, '50.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    const harap = Array.from({ length: 12 }, (_, i) =>
      i === 0 ? '50000000.00' : i === 6 ? '400000000.00' : '0.00',
    );
    expect(isi).toHaveBeenCalledWith('pr-1', 2027, harap);
  });

  it('nilai bulan yang tidak sah ditolak sebelum memanggil API', async () => {
    gambarLayar('proyek', profil());
    const isi = vi.spyOn(api, 'isiNilaiProyek');
    await userEvent.click(await screen.findByRole('button', { name: 'Nilai proyek P-27-01' }));
    const dialog = screen.getByRole('dialog');
    const feb = within(dialog).getByLabelText('Februari');
    await userEvent.clear(feb);
    await userEvent.type(feb, 'abc');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(within(dialog).getByText(/Isi nilai \(Rp\) yang sah/)).toBeInTheDocument();
    expect(isi).not.toHaveBeenCalled();
  });
});
