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
  },
  {
    category: 'contracted',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
  },
  {
    category: 'committed',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
  },
  {
    category: 'leads',
    jumlahProyek: 1,
    nilaiProyek: '400000000.00',
  },
];

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, 'ambilProyek').mockResolvedValue({
    tahun: 2027,
    proyek: [P1],
    ringkasan: RINGKASAN,
    target: '1000000000.00',
    pencapaian: {
      target: '1000000000.00',
      tingkat: [
        {
          kode: 'a',
          label: 'Carry Over + Berkontrak',
          utama: false,
          potensi: false,
          jumlah: '0.00',
          persen: 0,
          sisa: '1000000000.00',
        },
        {
          kode: 'b',
          label: '+ Committed Work',
          utama: true,
          potensi: false,
          jumlah: '0.00',
          persen: 0,
          sisa: '1000000000.00',
        },
        {
          kode: 'c',
          label: '+ Leads',
          utama: false,
          potensi: true,
          jumlah: '400000000.00',
          persen: 0.4,
          sisa: '600000000.00',
        },
      ],
    },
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

  it('ringkasan per kategori: Kategori · Jumlah proyek · Nilai proyek, total, tanpa selisih (US-89)', async () => {
    gambarLayar('proyek', profil());
    const ringkas = await screen.findByRole('table', { name: 'Ringkasan per kategori' });
    expect(
      within(ringkas)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Kategori penjualan 2027', 'Jumlah proyek', 'Nilai proyek']);
    const leads = within(ringkas).getByText('Leads').closest('tr')!;
    expect(within(leads).getByText('1')).toBeInTheDocument();
    expect(within(leads).getByText('400.000.000')).toBeInTheDocument();
    const total = within(ringkas)
      .getByText(/Total nilai proyek/)
      .closest('tr')!;
    expect(within(total).getByText('400.000.000')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('Belum dirinci per proyek');
    expect(document.body.textContent).not.toContain('Anggaran kategori');
  });

  it('menampilkan Target Penjualan dan blok pencapaian, dengan catatan bahwa nilai proyek bukan target (US-89)', async () => {
    gambarLayar('proyek', profil());
    const blok = await screen.findByRole('region', {
      name: /Pencapaian nilai proyek terhadap Target Penjualan/,
    });
    expect(within(blok).getAllByText(/1\.000\.000\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Nilai proyek bukan target/).length).toBeGreaterThan(0);
  });

  it('angka nilai proyek tampil dapat diklik: tombol dengan ikon pensil (US-89)', async () => {
    gambarLayar('proyek', profil());
    const tombol = await screen.findByRole('button', { name: 'Nilai proyek P-27-01' });
    expect(tombol.textContent).toContain('✎');
  });

  it('tambah proyek dengan nilai per bulan mengirim dua belas nilai; bulan kosong = 0 (US-89)', async () => {
    gambarLayar('proyek', profil());
    const tambah = vi
      .spyOn(api, 'tambahProyek')
      .mockResolvedValue({ ...P1, id: 'pr-2', code: 'P-27-02' });
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama proyek'), 'OOG Patimban');
    await userEvent.type(within(dialog).getByLabelText('Maret'), '25.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'OOG Patimban',
        bulan: Array.from({ length: 12 }, (_, i) => (i === 2 ? '25000000.00' : '0.00')),
      }),
    );
  });

  it('GAF Manajer tidak melihat isian nilai di form tambah proyek (US-89)', async () => {
    gambarLayar('proyek', profil({ peran: ['gaf'] }));
    await screen.findByText('Nilai proyek 2027');
    expect(screen.queryByRole('button', { name: '+ Tambah proyek' })).toBeNull();
  });

  it('istilah lama "Nilai anggaran" tidak muncul (US-84, K-51)', async () => {
    gambarLayar('proyek', profil());
    await screen.findByRole('button', { name: 'Nilai proyek P-27-01' });
    expect(document.body.textContent).not.toContain('Nilai anggaran');
    expect(document.body.textContent).not.toContain('Anggaran kategori');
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
