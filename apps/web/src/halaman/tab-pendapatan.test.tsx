/** Uji tab Pendapatan Anggaran Tahunan (US-20, FR-08, FR-06a, K-09). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KATEGORI_PENDAPATAN, type KategoriPendapatan } from '@hibudget/shared';
import * as api from '../api';
import type { BarisTab, RingkasanAnggaranTahunan, TabAnggaran } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(isi = true): RingkasanAnggaranTahunan {
  return {
    id: 'd-1',
    year: 2027,
    version: 1,
    status: 'draf',
    statusTampil: 'draf',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: null,
    catatanBukaKembali: null,
    catatanTolak: null,
    hak: { isi, ajukan: isi, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
  };
}

function baris(code: string, k: KategoriPendapatan, jan: string, boleh = true): BarisTab {
  const bulan = Array.from({ length: 12 }, () => '0.00');
  bulan[0] = jan;
  return {
    accountId: `a-${code}`,
    code,
    name: code === '4-10000' ? 'Autogate System Sales' : 'Maintenance Sales',
    type: 'revenue',
    location: 'bersama',
    kelompok: null,
    induk: { code, name: 'x' },
    category: k,
    bulan,
    total: jan,
    bolehSunting: boleh,
  };
}

function tab(boleh = true): TabAnggaran {
  return {
    tahun: 2027,
    dokumen: { id: 'd-1', version: 1, status: 'draf' },
    tab: 'pendapatan',
    baris: [
      ...KATEGORI_PENDAPATAN.map((k) =>
        baris('4-10000', k, k === 'contracted' ? '550000000.00' : '0.00', boleh),
      ),
      ...KATEGORI_PENDAPATAN.map((k) =>
        baris('4-30000', k, k === 'contracted' ? '100000000.00' : '0.00', boleh),
      ),
    ],
  };
}

async function bukaTab(peran: string[], isi = true, boleh = true) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok(isi));
  const ambil = vi.spyOn(api, 'ambilBarisAnggaran').mockResolvedValue(tab(boleh));
  gambarLayar('tahunan', profil({ peran: peran as never }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Target Penjualan' }));
  await screen.findByText('Autogate System Sales');
  return ambil;
}

afterEach(() => vi.restoreAllMocks());

describe('Tab Pendapatan', () => {
  it('menampilkan akun, empat kategori, total per kategori, dan total pendapatan', async () => {
    const ambil = await bukaTab(['amf']);
    expect(ambil).toHaveBeenCalledWith(2027, 'pendapatan');
    const kelompok = screen.getByText('Autogate System Sales').closest('tr')!;
    expect(within(kelompok).getAllByText('550.000.000')).toHaveLength(2); // Jan dan total
    const total = screen.getByText('TOTAL PENJUALAN').closest('tr')!;
    expect(within(total).getAllByText('650.000.000')).toHaveLength(2);
    const totalBerkontrak = screen
      .getAllByText('Berkontrak (Contracted Work)')
      .map((e) => e.closest('tr')!)
      .at(-1)!;
    expect(within(totalBerkontrak).getAllByText('650.000.000')).toHaveLength(2);
    expect(screen.getByLabelText('4-10000 Berkontrak (Contracted Work) Jan')).toHaveValue(
      '550.000.000',
    );
  });

  it('mengubah sel menyimpan nilai bulan dan kategori itu', async () => {
    await bukaTab(['amf']);
    const ubah = vi.spyOn(api, 'ubahBarisAnggaran').mockResolvedValue({ diubah: 1 });
    const sel = screen.getByLabelText('4-30000 Leads Mar');
    await userEvent.clear(sel);
    await userEvent.type(sel, '25.000.000{Enter}');
    expect(ubah).toHaveBeenCalledWith(2027, [
      { accountId: 'a-4-30000', category: 'leads', month: 3, amount: '25000000.00' },
    ]);
  });

  it('sel tidak berubah tidak memanggil API', async () => {
    await bukaTab(['amf']);
    const ubah = vi.spyOn(api, 'ubahBarisAnggaran');
    const sel = screen.getByLabelText('4-10000 Berkontrak (Contracted Work) Jan');
    await userEvent.click(sel);
    await userEvent.tab();
    expect(ubah).not.toHaveBeenCalled();
  });

  it('peran yang hanya melihat: sel terkunci dan tanpa tombol tambah', async () => {
    await bukaTab(['gaf'], false, false);
    expect(screen.getByLabelText('4-10000 Berkontrak (Contracted Work) Jan')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: '+ Tambah akun penjualan' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Hanya Asisten Manajer Finance/)).toBeInTheDocument();
  });

  it('menambah akun pendapatan yang belum dianggarkan', async () => {
    await bukaTab(['amf']);
    vi.spyOn(api, 'ambilAkun').mockResolvedValue({
      sinkronTerakhir: null,
      akun: [
        {
          id: 'a-4-20000',
          code: '4-20000',
          name: 'BPA Sales',
          type: 'revenue',
          kelompok: null,
          location: 'bersama',
          isActive: true,
          belumDianggarkan: true,
        },
      ],
    });
    const tambah = vi
      .spyOn(api, 'tambahAkunAnggaran')
      .mockResolvedValue([baris('4-20000', 'carry_over', '0.00')]);
    await userEvent.click(screen.getByRole('button', { name: '+ Tambah akun penjualan' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.selectOptions(
      await within(dialog).findByLabelText('Akun penjualan dari COA Jurnal'),
      '4-20000 — BPA Sales',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tambah' }));
    expect(tambah).toHaveBeenCalledWith(2027, 'a-4-20000');
  });
});
