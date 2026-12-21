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
  client: null,
  projectType: null,
  startYear: 2027,
  jurnalProductName: null,
  akun: { id: 'a-1', code: '4-40100', name: 'Pendapatan Jasa' },
  category: 'leads',
  bulan: Array.from({ length: 12 }, (_, i) => (i === 6 ? '400000000.00' : '0.00')),
  nilai: '400000000.00',
  hpp: [],
  hppBulan: Array.from({ length: 12 }, () => '0.00'),
  hppTotal: '0.00',
  margin: { margin: '400000000.00', persen: 1, hppBelumDiisi: true },
  realisasi: {
    adaTransaksi: false,
    invoiceTanpaPpn: '0.00',
    hppRealisasi: '0.00',
    biaya: '0.00',
    margin: null,
    persen: null,
  },
};

const HPP_A = {
  id: 'h-1',
  code: '5-31100',
  name: 'Subkontraktor',
  type: 'cogs' as const,
  kelompok: null,
  location: 'bersama' as const,
  isActive: true,
  belumDianggarkan: false,
};
const HPP_B = { ...HPP_A, id: 'h-2', code: '5-32100', name: 'Material' };

const RINGKASAN: api.RingkasanKategori[] = [
  {
    category: 'carry_over',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
    hppProyek: '0.00',
    margin: { margin: '0.00', persen: null, hppBelumDiisi: true },
    realisasi: {
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
      margin: null,
      persen: null,
    },
  },
  {
    category: 'contracted',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
    hppProyek: '0.00',
    margin: { margin: '0.00', persen: null, hppBelumDiisi: true },
    realisasi: {
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
      margin: null,
      persen: null,
    },
  },
  {
    category: 'committed',
    jumlahProyek: 0,
    nilaiProyek: '0.00',
    hppProyek: '0.00',
    margin: { margin: '0.00', persen: null, hppBelumDiisi: true },
    realisasi: {
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
      margin: null,
      persen: null,
    },
  },
  {
    category: 'leads',
    jumlahProyek: 1,
    nilaiProyek: '400000000.00',
    hppProyek: '0.00',
    margin: { margin: '400000000.00', persen: 1, hppBelumDiisi: true },
    realisasi: {
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
      margin: null,
      persen: null,
    },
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
  vi.spyOn(api, 'ambilJenisProyek').mockResolvedValue({
    jenis: [
      { jenis: 'Autogate', akun: { id: 'a-1', code: '4-40100', name: 'Pendapatan Jasa' } },
      { jenis: 'BPA', akun: null },
    ],
  });
  vi.spyOn(api, 'ambilAkun').mockImplementation(async (saringan) => ({
    sinkronTerakhir: null,
    akun:
      saringan?.section === 'hpp'
        ? [HPP_A, HPP_B]
        : [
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
  }));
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
    await userEvent.type(screen.getByLabelText('Nama client *'), 'JICT');
    await userEvent.type(screen.getByLabelText('Nama proyek *'), 'OOG Patimban');
    await userEvent.selectOptions(screen.getByLabelText('Kategori penjualan 2027'), 'committed');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith({
      client: 'JICT',
      projectType: 'Autogate',
      tahun: 2027,
      name: 'OOG Patimban',
      category: 'committed',
      revenueAccountId: 'a-1',
      jurnalProductName: '',
      year: 2027,
    });
  });

  it('kode proyek tersusun otomatis dan tampil hanya-baca saat mengetik (US-97)', async () => {
    gambarLayar('proyek', profil());
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama client *'), 'PT. Semen Padang');
    await userEvent.selectOptions(within(dialog).getByLabelText('Jenis proyek *'), 'Maintenance');
    await userEvent.type(within(dialog).getByLabelText('Nama proyek *'), 'Terminal 3');
    const kode = within(dialog).getByLabelText('Kode proyek (otomatis, tag Jurnal)');
    expect(kode).toHaveAttribute('readonly');
    expect(kode).toHaveValue('#PTSemenPadang_Maintenance_Terminal3_2027');
    const tahun = within(dialog).getByLabelText('Tahun');
    await userEvent.clear(tahun);
    await userEvent.type(tahun, '2028');
    expect(kode).toHaveValue('#PTSemenPadang_Maintenance_Terminal3_2028');
  });

  it('jenis proyek memilih akun penjualan dari pemetaan (US-97)', async () => {
    gambarLayar('proyek', profil());
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByLabelText('Jenis proyek *'), 'Autogate');
    expect(within(dialog).getByLabelText('Akun penjualan')).toHaveValue('a-1');
  });

  it('client atau nama kosong ditolak sebelum memanggil API (US-97)', async () => {
    gambarLayar('proyek', profil());
    const tambah = vi.spyOn(api, 'tambahProyek');
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(within(dialog).getByText('Nama client wajib diisi')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Nama client *'), 'JICT');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(within(dialog).getByText('Nama proyek wajib diisi')).toBeInTheDocument();
    expect(tambah).not.toHaveBeenCalled();
  });

  it('kolom kode berjudul "Kode proyek (tag Jurnal)" (US-97)', async () => {
    gambarLayar('proyek', profil());
    expect(await screen.findByText('Kode proyek (tag Jurnal)')).toBeInTheDocument();
  });

  it('AMF memetakan jenis proyek ke akun penjualan (US-97)', async () => {
    gambarLayar('proyek', profil());
    const petakan = vi.spyOn(api, 'petakanJenisProyek').mockResolvedValue({ jenis: [] });
    const peta = await screen.findByRole('region', {
      name: 'Pemetaan jenis proyek ke akun penjualan',
    });
    await within(peta).findAllByRole('option', { name: /4-40100/ });
    await userEvent.selectOptions(within(peta).getByLabelText('BPA'), 'a-1');
    expect(petakan).toHaveBeenCalledWith('BPA', 'a-1');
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
    ).toEqual([
      'Kategori penjualan 2027',
      'Jumlah proyek',
      'Nilai proyek',
      'HPP proyek',
      'Margin (Rp)',
      'Margin (%)',
      'Invoice bertag',
      'HPP realisasi',
      'Margin realisasi (Rp)',
      'Margin realisasi (%)',
    ]);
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
    await userEvent.type(within(dialog).getByLabelText('Nama client *'), 'JICT');
    await userEvent.type(within(dialog).getByLabelText('Nama proyek *'), 'OOG Patimban');
    await userEvent.type(within(dialog).getByLabelText('Nilai proyek Mar'), '25.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'OOG Patimban',
        bulan: Array.from({ length: 12 }, (_, i) => (i === 2 ? '25000000.00' : '0.00')),
      }),
    );
    expect(tambah.mock.calls[0]![0]).not.toHaveProperty('hpp');
  });

  it('tambah proyek dengan beberapa akun HPP: total dan margin dihitung ulang, hpp dikirim (US-93)', async () => {
    gambarLayar('proyek', profil());
    const tambah = vi
      .spyOn(api, 'tambahProyek')
      .mockResolvedValue({ ...P1, id: 'pr-2', code: 'P-27-02' });
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama client *'), 'JICT');
    await userEvent.type(within(dialog).getByLabelText('Nama proyek *'), 'OOG Patimban');
    await userEvent.type(within(dialog).getByLabelText('Nilai proyek Jan'), '1000000');
    await userEvent.click(within(dialog).getByRole('button', { name: '+ Tambah akun HPP' }));
    await userEvent.selectOptions(within(dialog).getByLabelText('Akun HPP 1'), 'h-1');
    await userEvent.type(within(dialog).getByLabelText('HPP 1 Jan'), '300000');
    await userEvent.click(within(dialog).getByRole('button', { name: '+ Tambah akun HPP' }));
    await userEvent.selectOptions(within(dialog).getByLabelText('Akun HPP 2'), 'h-2');
    await userEvent.type(within(dialog).getByLabelText('HPP 2 Feb'), '100000');
    expect(dialog.querySelector('[data-uji="total-hpp"]')!.textContent).toBe('400.000');
    expect(dialog.querySelector('[data-uji="margin-rencana"]')!.textContent).toContain('600.000');
    expect(dialog.querySelector('[data-uji="margin-rencana"]')!.textContent).toContain('60%');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    const nol = (i: number, v: string) =>
      Array.from({ length: 12 }, (_, k) => (k === i ? v : '0.00'));
    expect(tambah).toHaveBeenCalledWith(
      expect.objectContaining({
        hpp: [
          { accountId: 'h-1', bulan: nol(0, '300000.00') },
          { accountId: 'h-2', bulan: nol(1, '100000.00') },
        ],
      }),
    );
  });

  it('baris HPP berisi tanpa akun ditolak; baris kosong diabaikan; baris dapat dihapus (US-93)', async () => {
    gambarLayar('proyek', profil());
    const tambah = vi.spyOn(api, 'tambahProyek');
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah proyek' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama client *'), 'JICT');
    await userEvent.type(within(dialog).getByLabelText('Nama proyek *'), 'X Proyek');
    await userEvent.click(within(dialog).getByRole('button', { name: '+ Tambah akun HPP' }));
    await userEvent.type(within(dialog).getByLabelText('HPP 1 Jan'), '5');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(
      within(dialog).getByText('Pilih akun HPP untuk setiap baris HPP yang diisi'),
    ).toBeInTheDocument();
    expect(tambah).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hapus akun HPP 1' }));
    expect(within(dialog).queryByLabelText('Akun HPP 1')).toBeNull();
  });

  it('AMF mengisi HPP proyek lewat dialog: akun × bulan (US-93)', async () => {
    gambarLayar('proyek', profil());
    const isi = vi.spyOn(api, 'isiHppProyek').mockResolvedValue({ ...P1, hppTotal: '70.00' });
    await userEvent.click(await screen.findByRole('button', { name: 'HPP proyek P-27-01' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Proyek Leads: biaya tersimpan/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('5-31100 Mar'), '70');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(isi).toHaveBeenCalledWith('pr-1', 2027, [
      {
        accountId: 'h-1',
        bulan: Array.from({ length: 12 }, (_, i) => (i === 2 ? '70.00' : '0.00')),
      },
    ]);
  });

  it('HPP proyek yang sudah ada tampil di dialog dan dikirim apa adanya (US-93)', async () => {
    const dasar = await api.ambilProyek();
    const hpp = Array.from({ length: 12 }, (_, i) => (i === 0 ? '1500.50' : '0.00'));
    vi.spyOn(api, 'ambilProyek').mockResolvedValue({
      ...dasar,
      proyek: [
        {
          ...P1,
          hpp: [
            {
              accountId: 'h-1',
              code: '5-31100',
              name: 'Subkontraktor',
              bulan: hpp,
              total: '1500.50',
            },
          ],
          hppTotal: '1500.50',
          margin: { margin: '399998499.50', persen: 0.999, hppBelumDiisi: false },
          realisasi: {
            adaTransaksi: false,
            invoiceTanpaPpn: '0.00',
            hppRealisasi: '0.00',
            biaya: '0.00',
            margin: null,
            persen: null,
          },
        },
      ],
    });
    const isi = vi.spyOn(api, 'isiHppProyek').mockResolvedValue(P1);
    gambarLayar('proyek', profil());
    await userEvent.click(await screen.findByRole('button', { name: /HPP proyek P-27-01/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('5-31100 Jan')).toHaveValue('1.500,50');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(isi).toHaveBeenCalledWith('pr-1', 2027, [{ accountId: 'h-1', bulan: hpp }]);
  });

  it('margin realisasi: angka bila ada transaksi bertag, keterangan bila tidak (US-99)', async () => {
    const dasar = await api.ambilProyek();
    const realisasi = {
      adaTransaksi: true,
      invoiceTanpaPpn: '1000000.00',
      hppRealisasi: '300000.00',
      biaya: '1250000.00',
      margin: '-250000.00',
      persen: -0.25,
    };
    vi.spyOn(api, 'ambilProyek').mockResolvedValue({
      ...dasar,
      proyek: [
        { ...P1, realisasi },
        { ...P1, id: 'pr-2', code: '#B_C_D_2027', name: 'Kedua' },
      ],
      ringkasan: dasar.ringkasan.map((k) => (k.category === 'leads' ? { ...k, realisasi } : k)),
    });
    gambarLayar('proyek', profil());
    const baris = (await screen.findByText(P1.code)).closest('tr')!;
    expect(within(baris).getByText('1.000.000')).toBeInTheDocument();
    expect(within(baris).getByText('300.000')).toBeInTheDocument();
    expect(within(baris).getByText('-250.000')).toBeInTheDocument();
    expect(within(baris).getByText('-25%')).toBeInTheDocument();
    const kosong = screen.getByText('#B_C_D_2027').closest('tr')!;
    expect(within(kosong).getByText('belum ada transaksi bertag')).toBeInTheDocument();
  });

  it('peran tanpa hak HPP proyek hanya melihat angkanya (US-93)', async () => {
    gambarLayar('proyek', profil({ peran: ['ama'] }));
    await screen.findByRole('combobox', { name: 'Kategori P-27-01' });
    expect(screen.queryByRole('button', { name: 'HPP proyek P-27-01' })).not.toBeInTheDocument();
    const baris = screen.getByText('Autogate Terminal K').closest('tr')!;
    expect(within(baris).getByText('HPP belum diisi')).toBeInTheDocument();
  });

  it('margin per proyek dan per kategori: Rp dan %, total; HPP belum diisi bukan margin 100% (US-95)', async () => {
    const dasar = await api.ambilProyek();
    const lengkap: RingkasanProyek = {
      ...P1,
      id: 'pr-9',
      code: 'P-27-09',
      name: 'Proyek Lengkap',
      category: 'contracted',
      nilai: '1000000.00',
      hppTotal: '700000.00',
      hpp: [],
      margin: { margin: '300000.00', persen: 0.3, hppBelumDiisi: false },
      realisasi: {
        adaTransaksi: false,
        invoiceTanpaPpn: '0.00',
        hppRealisasi: '0.00',
        biaya: '0.00',
        margin: null,
        persen: null,
      },
    };
    vi.spyOn(api, 'ambilProyek').mockResolvedValue({
      ...dasar,
      proyek: [P1, lengkap],
      ringkasan: dasar.ringkasan.map((k) =>
        k.category === 'contracted'
          ? {
              ...k,
              jumlahProyek: 1,
              nilaiProyek: '1000000.00',
              hppProyek: '700000.00',
              margin: { margin: '300000.00', persen: 0.3, hppBelumDiisi: false },
              realisasi: {
                adaTransaksi: false,
                invoiceTanpaPpn: '0.00',
                hppRealisasi: '0.00',
                biaya: '0.00',
                margin: null,
                persen: null,
              },
            }
          : k,
      ),
    });
    gambarLayar('proyek', profil());
    const baris = (await screen.findByText('Proyek Lengkap')).closest('tr')!;
    expect(within(baris).getByText('300.000')).toBeInTheDocument();
    expect(within(baris).getByText('30%')).toBeInTheDocument();
    // Proyek tanpa HPP: margin "—", bukan 100%.
    const kosong = screen.getByText('Autogate Terminal K').closest('tr')!;
    expect(within(kosong).queryByText('100%')).not.toBeInTheDocument();
    expect(within(kosong).getAllByText('—')).toHaveLength(2);
    // Ringkasan kategori.
    const ringkas = screen.getByRole('table', { name: 'Ringkasan per kategori' });
    const kat = within(ringkas).getByText('Berkontrak (Contracted Work)').closest('tr')!;
    expect(within(kat).getByText('700.000')).toBeInTheDocument();
    expect(within(kat).getByText('30%')).toBeInTheDocument();
    const leads = within(ringkas).getByText('Leads').closest('tr')!;
    expect(within(leads).getByText('HPP belum diisi')).toBeInTheDocument();
    // Total semua proyek.
    const total = screen.getByText(/Total semua proyek/).closest('tr')!;
    expect(within(total).getByText('401.000.000')).toBeInTheDocument();
  });

  it('terkunci: dialog HPP tidak tersedia (US-93)', async () => {
    gambarLayar('proyek', profil(), 'diajukan');
    await screen.findByRole('combobox', { name: 'Kategori P-27-01' });
    expect(screen.queryByRole('button', { name: 'HPP proyek P-27-01' })).not.toBeInTheDocument();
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

  it('isian nilai memformat #.### sambil diketik dan mengabaikan huruf; disimpan tanpa pemisah (US-100)', async () => {
    gambarLayar('proyek', profil());
    const isi = vi.spyOn(api, 'isiNilaiProyek').mockResolvedValue(P1);
    await userEvent.click(await screen.findByRole('button', { name: 'Nilai proyek P-27-01' }));
    const dialog = screen.getByRole('dialog');
    const feb = within(dialog).getByLabelText('Februari');
    await userEvent.clear(feb);
    await userEvent.type(feb, 'ab');
    expect(feb).toHaveValue('');
    await userEvent.type(feb, '15000000000');
    expect(feb).toHaveValue('15.000.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(isi).toHaveBeenCalled();
    expect(isi.mock.calls[0]![2]![1]).toBe('15000000000.00');
  });
});
