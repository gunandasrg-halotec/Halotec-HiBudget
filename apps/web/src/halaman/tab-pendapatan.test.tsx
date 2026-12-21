/** Uji tab Target Penjualan Anggaran Tahunan (US-87, Sprint 14; US-85, US-86). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { DaftarProyek, RingkasanAnggaranTahunan, RingkasanProyek } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(
  o: { isiTarget?: boolean; target?: string | null; status?: 'draf' | 'diajukan' | 'ditutup' } = {},
): RingkasanAnggaranTahunan {
  return {
    id: 'd-1',
    year: 2027,
    version: 1,
    status: o.status ?? 'draf',
    statusTampil: o.status === 'diajukan' ? 'menunggu_gaf' : (o.status ?? 'draf'),
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: null,
    catatanBukaKembali: null,
    catatanTolak: null,
    targetPenjualan: o.target ?? null,
    hak: {
      isi: true,
      isiTarget: o.isiTarget ?? false,
      ajukan: false,
      setujui: false,
      tutup: false,
      bukaKembali: false,
    },
    cakupan: 'all',
  };
}

function proyek(
  code: string,
  name: string,
  category: RingkasanProyek['category'],
  jan: string,
): RingkasanProyek {
  const bulan = Array.from({ length: 12 }, () => '0.00');
  bulan[0] = jan;
  return {
    id: `p-${code}`,
    code,
    name,
    client: null,
    projectType: null,
    startYear: 2027,
    jurnalProductName: null,
    akun: { id: 'a-1', code: '4-10000', name: 'Autogate System Sales' },
    category,
    bulan,
    nilai: jan,
    hpp: [],
    hppBulan: Array.from({ length: 12 }, () => '0.00'),
    hppTotal: '0.00',
    margin: { margin: jan, persen: null, hppBelumDiisi: true },
    realisasi: {
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
      margin: null,
      persen: null,
    },
  };
}

const DAFTAR: DaftarProyek = {
  tahun: 2027,
  proyek: [
    proyek('P-27-01', 'Autogate Terminal K', 'contracted', '550000000.00'),
    proyek('P-27-02', 'Prospek Pelabuhan', 'leads', '900000000.00'),
  ],
  ringkasan: [],
  target: '1000000000.00',
  pencapaian: {
    target: '1000000000.00',
    tingkat: [
      {
        kode: 'a',
        label: 'Carry Over + Berkontrak',
        jumlah: '550000000.00',
        persen: 0.55,
        sisa: '450000000.00',
      },
      {
        kode: 'b',
        label: '+ Committed Work',
        jumlah: '550000000.00',
        persen: 0.55,
        sisa: '450000000.00',
        utama: true,
      },
      {
        kode: 'c',
        label: '+ Leads',
        jumlah: '1450000000.00',
        persen: 1.45,
        sisa: '0.00',
        potensi: true,
      },
    ],
  } as never,
};

async function bukaTab(peran: string[], d: RingkasanAnggaranTahunan) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(d);
  vi.spyOn(api, 'ambilProyek').mockResolvedValue(DAFTAR);
  gambarLayar('tahunan', profil({ peran: peran as never }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Target Penjualan' }));
  await screen.findByText(/Target Penjualan 2027/);
}

afterEach(() => vi.restoreAllMocks());

describe('Tab Target Penjualan', () => {
  it('target kosong tampil "Target belum diisi"', async () => {
    await bukaTab(['dir'], dok({ isiTarget: true }));
    expect(screen.getByText('Target belum diisi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Isi target' })).toBeInTheDocument();
  });

  it('Direktur mengisi target; nilai dikirim sebagai Rupiah utuh', async () => {
    await bukaTab(['dir'], dok({ isiTarget: true }));
    const ubah = vi.spyOn(api, 'ubahTargetPenjualan').mockResolvedValue(dok({ target: '1.00' }));
    await userEvent.click(screen.getByRole('button', { name: 'Isi target' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Target Penjualan'), '50.000.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(ubah).toHaveBeenCalledWith(2027, '50000000000.00');
  });

  it('mengosongkan isian mengirim null', async () => {
    await bukaTab(['dir'], dok({ isiTarget: true, target: '1000000000.00' }));
    const ubah = vi.spyOn(api, 'ubahTargetPenjualan').mockResolvedValue(dok());
    await userEvent.click(screen.getByRole('button', { name: 'Ubah target' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Target Penjualan'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(ubah).toHaveBeenCalledWith(2027, null);
  });

  it('peran lain hanya melihat target: tanpa tombol ubah', async () => {
    await bukaTab(['amf'], dok({ target: '50000000000.00' }));
    expect(screen.getByText('50.000.000.000')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /target/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Hanya Direktur yang dapat mengisi target/)).toBeInTheDocument();
  });

  it('terkunci saat diajukan: tombol ubah tidak ada', async () => {
    await bukaTab(['dir'], dok({ status: 'diajukan', target: '1000000000.00' }));
    expect(screen.queryByRole('button', { name: 'Ubah target' })).not.toBeInTheDocument();
    expect(screen.getByText(/Terkunci selama dokumen diajukan/)).toBeInTheDocument();
  });

  it('tidak ada tombol tambah akun penjualan dan tidak ada isian sel', async () => {
    await bukaTab(['amf'], dok());
    expect(screen.queryByRole('button', { name: /Tambah akun penjualan/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Rincian rencana penjualan/ }));
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });

  it('rincian terlipat lebih dulu; dibuka menampilkan kategori dan proyek, Leads di luar total', async () => {
    await bukaTab(['amf'], dok());
    const tombol = screen.getByRole('button', { name: /Rincian rencana penjualan/ });
    expect(tombol).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Autogate Terminal K')).not.toBeInTheDocument();
    await userEvent.click(tombol);
    expect(tombol).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Autogate Terminal K/)).toBeInTheDocument();
    const total = screen.getByText('TOTAL RENCANA PENJUALAN').closest('tr')!;
    expect(within(total).getAllByText('550.000.000')).toHaveLength(2); // Jan dan total, tanpa Leads
    expect(screen.getByText(/Leads — tidak masuk rencana/)).toBeInTheDocument();
    await userEvent.click(tombol);
    expect(screen.queryByText(/Autogate Terminal K/)).not.toBeInTheDocument();
  });

  it('kategori tanpa proyek tampil nol dengan tautan tambah proyek', async () => {
    await bukaTab(['amf'], dok());
    await userEvent.click(screen.getByRole('button', { name: /Rincian rencana penjualan/ }));
    expect(screen.getAllByRole('link', { name: '+ Tambah proyek' }).length).toBeGreaterThan(0);
    const carry = screen.getByText('Carry Over').closest('tr')!;
    expect(within(carry).getAllByText('0').length).toBeGreaterThan(0);
  });

  it('menampilkan blok pencapaian bertingkat dengan angka utama dan potensi', async () => {
    await bukaTab(['dir'], dok({ isiTarget: true, target: '1000000000.00' }));
    const blok = screen.getByRole('region', {
      name: /Pencapaian nilai proyek terhadap Target Penjualan/,
    });
    expect(within(blok).getByText('angka utama')).toBeInTheDocument();
    expect(within(blok).getByText('potensi')).toBeInTheDocument();
  });
});
