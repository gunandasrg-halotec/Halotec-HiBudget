/** Uji tab HPP / Beban Operasional / Lain-lain (US-21, FR-06, SRS-S05). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { BarisTab, RingkasanAnggaranTahunan } from '../api';
import { kelompokkan } from './anggaran-tahunan/TabBiaya';
import { gambarLayar, profil } from './uji-bantu';

function dok(cakupan: 'all' | 'medan' = 'all'): RingkasanAnggaranTahunan {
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
    hak: { isi: true, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    cakupan,
  };
}

function baris(
  code: string,
  name: string,
  induk: [string, string],
  jan: string,
  sisa: Partial<BarisTab> = {},
): BarisTab {
  const bulan = Array.from({ length: 12 }, () => '0.00');
  bulan[0] = jan;
  return {
    accountId: `a-${code}`,
    code,
    name,
    type: 'cogs',
    location: 'bersama',
    kelompok: null,
    induk: { code: induk[0], name: induk[1] },
    category: null,
    bulan,
    total: jan,
    bulanProyek: Array.from({ length: 12 }, () => '0.00'),
    bolehSunting: true,
    ...sisa,
  };
}

const GAJI: [string, string] = ['5-30000', 'Wages and Salaries'];
const BELI: [string, string] = ['5-10000', 'Purchasing'];
const BARIS = [
  baris('5-31100', 'BPAD Medan Salaries', GAJI, '46700000.00', { location: 'medan' }),
  baris('5-31200', 'BPAD Jakarta Salaries', GAJI, '10000000.00', {
    location: 'jakarta',
    bolehSunting: false,
  }),
  baris('5-12000', 'Hardware', BELI, '683300000.00', { bolehSunting: false }),
];

const SUBKON = {
  id: 'a-5-15000',
  code: '5-15000',
  name: 'Subcontractor Expense',
  type: 'cogs' as const,
  kelompok: null,
  location: 'bersama' as const,
  isActive: true,
  belumDianggarkan: true,
};

async function bukaHpp(peran: string, cakupan: 'all' | 'medan' = 'all', calon = [SUBKON]) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok(cakupan));
  vi.spyOn(api, 'ambilAkun').mockResolvedValue({ sinkronTerakhir: null, akun: calon });
  vi.spyOn(api, 'ambilProyek').mockResolvedValue({ tahun: 2027, proyek: [], ringkasan: [] });
  const ambil = vi.spyOn(api, 'ambilBarisAnggaran').mockResolvedValue({
    tahun: 2027,
    dokumen: { id: 'd-1', version: 1, status: 'draf' },
    tab: 'hpp',
    baris: BARIS,
  });
  gambarLayar('tahunan', profil({ peran: [peran] as never, cakupan }));
  await userEvent.click(await screen.findByRole('tab', { name: 'HPP' }));
  await screen.findByText('BPAD Medan Salaries');
  return ambil;
}

afterEach(() => vi.restoreAllMocks());

describe('Tab HPP', () => {
  it('kelompokkan mengurutkan induk menurut kode', () => {
    expect(kelompokkan(BARIS).map((g) => g.induk.code)).toEqual(['5-10000', '5-30000']);
  });

  it('menampilkan bagian, kelompok dengan jumlah, akun, dan total bagian', async () => {
    const ambil = await bukaHpp('staff_mdn', 'medan');
    expect(ambil).toHaveBeenCalledWith(2027, 'hpp');
    expect(screen.getByText('HPP umum — diisi manual per akun (5-00000)')).toBeInTheDocument();
    const gaji = screen.getByText('Wages and Salaries').closest('tr')!;
    expect(within(gaji).getAllByText('56.700.000')).toHaveLength(2);
    const total = screen.getByText('TOTAL HPP UMUM').closest('tr')!;
    expect(within(total).getAllByText('740.000.000')).toHaveLength(2);
    // Staf Medan: akun Medan dapat diisi, akun lain terkunci (K-15).
    expect(screen.getByLabelText('5-31100 Jan')).toBeEnabled();
    expect(screen.getByLabelText('5-31200 Jan')).toBeDisabled();
    expect(screen.getByLabelText('5-31200 Jan').closest('tr')).toHaveClass('kunci');
    expect(screen.getAllByText('Medan').length).toBeGreaterThan(0);
  });

  it('kelompok dapat ditutup dan dibuka', async () => {
    await bukaHpp('amf');
    const tombol = screen.getByRole('button', { name: 'Tutup kelompok Wages and Salaries' });
    await userEvent.click(tombol);
    expect(screen.queryByText('BPAD Medan Salaries')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Buka kelompok Wages and Salaries' }));
    expect(screen.getByText('BPAD Medan Salaries')).toBeInTheDocument();
  });

  it('mengisi sel menyimpan nilai juta sebagai rupiah tanpa kategori', async () => {
    await bukaHpp('staff_mdn', 'medan');
    const ubah = vi.spyOn(api, 'ubahBarisAnggaran').mockResolvedValue({ diubah: 1 });
    const sel = screen.getByLabelText('5-31100 Feb');
    await userEvent.clear(sel);
    await userEvent.type(sel, '46.700.000{Enter}');
    expect(ubah).toHaveBeenCalledWith(2027, [
      { accountId: 'a-5-31100', category: null, month: 2, amount: '46700000.00' },
    ]);
  });

  it('US-24: AMF menambah baris akun COA yang belum dianggarkan', async () => {
    const ambil = await bukaHpp('amf');
    const tambah = vi.spyOn(api, 'tambahAkunAnggaran').mockResolvedValue([]);
    expect(api.ambilAkun).toHaveBeenCalledWith({ section: 'hpp', unbudgeted: true });
    expect(await screen.findByText(/1 akun di COA Jurnal belum dianggarkan/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '+ Tambah baris akun' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText('Tambah baris akun — Harga Pokok Penjualan (5-00000)'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Akun dari Daftar Akun (COA) Jurnal')).toHaveValue(
      'a-5-15000',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tambah' }));
    expect(tambah).toHaveBeenCalledWith(2027, 'a-5-15000');
    expect(
      await screen.findByText('Baris akun ditambahkan — isi nilainya per bulan'),
    ).toBeInTheDocument();
    expect(ambil.mock.calls.length).toBeGreaterThan(1);
  });

  it('US-24: tanpa akun tersisa, tombol hanya memberi tahu', async () => {
    await bukaHpp('amf', 'all', []);
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah baris akun' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      await screen.findByText(
        'Semua akun Harga Pokok Penjualan di COA Jurnal sudah ada di anggaran',
      ),
    ).toBeInTheDocument();
  });

  it('US-24: staf tidak melihat tombol tambah baris', async () => {
    await bukaHpp('staff_mdn', 'medan');
    expect(screen.queryByRole('button', { name: '+ Tambah baris akun' })).not.toBeInTheDocument();
  });
});
