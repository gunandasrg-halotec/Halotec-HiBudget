/** Uji layar Item Aset CAPEX (US-17, FR-09, K-10). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { DaftarItemCapex, RingkasanItemCapex } from '../api';
import { bulanPerolehan } from './HalamanAsetCapex';
import { gambarLayar, profil } from './uji-bantu';

function nol(): string[] {
  return Array.from({ length: 12 }, () => '0.00');
}

function item(sisa: Partial<RingkasanItemCapex>): RingkasanItemCapex {
  const bulan = nol();
  bulan[2] = '150000000.00';
  return {
    id: 'c-1',
    code: 'A-1',
    name: 'Server & storage pusat data',
    category: 'Hardware',
    bulan,
    total: '150000000.00',
    ...sisa,
  };
}

function daftar(status = 'draf'): DaftarItemCapex {
  const bulan = nol();
  bulan[5] = '450000000.00';
  return {
    tahun: 2027,
    dokumen: { id: 'd', version: 1, status },
    item: [
      item({}),
      item({
        id: 'c-2',
        code: 'A-2',
        name: 'Kendaraan operasional',
        category: 'Kendaraan',
        bulan,
        total: '450000000.00',
      }),
    ],
    total: '600000000.00',
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Layar Item Aset CAPEX', () => {
  it('bulanPerolehan menyebut bulan bernilai', () => {
    const b = nol();
    b[2] = '1.00';
    b[5] = '2.00';
    expect(bulanPerolehan(b)).toBe('Maret, Juni');
    expect(bulanPerolehan(nol())).toBe('—');
  });

  it('menampilkan tabel mockup dan total CAPEX', async () => {
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue(daftar());
    gambarLayar('aset', profil({ peran: ['ama'] }));
    expect(await screen.findByText('Server & storage pusat data')).toBeInTheDocument();
    expect(screen.getByText('Maret')).toBeInTheDocument();
    expect(screen.getByText('Juni')).toBeInTheDocument();
    const total = screen.getByText('Total CAPEX').closest('tr')!;
    expect(within(total).getByText('Rp 600.000.000')).toBeInTheDocument();
    // AMA hanya melihat.
    expect(screen.queryByRole('button', { name: '+ Tambah item aset' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus A-1' })).not.toBeInTheDocument();
  });

  it('AMF menambah item dengan bulan dan nilai perolehan', async () => {
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue(daftar());
    const tambah = vi.spyOn(api, 'tambahItemCapex').mockResolvedValue(item({ code: 'A-3' }));
    gambarLayar('aset', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah item aset' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama item aset'), 'Genset kantor');
    await userEvent.selectOptions(
      within(dialog).getByLabelText('Kategori aset'),
      'Peralatan teknis',
    );
    await userEvent.selectOptions(within(dialog).getByLabelText('Bulan perolehan'), 'April');
    await userEvent.type(within(dialog).getByLabelText('Nilai perolehan (Rp)'), '75.000.000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(tambah).toHaveBeenCalledWith({
      year: 2027,
      name: 'Genset kantor',
      category: 'Peralatan teknis',
      month: 4,
      amount: '75000000',
    });
    expect(await screen.findByText('Item aset ditambahkan')).toBeInTheDocument();
  });

  it('menolak nilai kosong sebelum memanggil API', async () => {
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue(daftar());
    const tambah = vi.spyOn(api, 'tambahItemCapex');
    gambarLayar('aset', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: '+ Tambah item aset' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama item aset'), 'Genset');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(within(dialog).getByText('Isi nilai perolehan lebih dari nol')).toBeInTheDocument();
    expect(tambah).not.toHaveBeenCalled();
  });

  it('mengubah dan menghapus item', async () => {
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue(daftar());
    const ubah = vi.spyOn(api, 'ubahItemCapex').mockResolvedValue(item({ name: 'Server baru' }));
    const hapus = vi.spyOn(api, 'hapusItemCapex').mockResolvedValue(undefined);
    gambarLayar('aset', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ubah A-1' }));
    const dialog = screen.getByRole('dialog');
    const nama = within(dialog).getByLabelText('Nama item aset');
    await userEvent.clear(nama);
    await userEvent.type(nama, 'Server baru');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    expect(ubah).toHaveBeenCalledWith('c-1', { name: 'Server baru', category: 'Hardware' });

    await userEvent.click(await screen.findByRole('button', { name: 'Hapus A-2' }));
    const konfirmasi = screen.getByRole('dialog');
    expect(within(konfirmasi).getByText('Rp 450.000.000')).toBeInTheDocument();
    await userEvent.click(within(konfirmasi).getByRole('button', { name: 'Hapus' }));
    expect(hapus).toHaveBeenCalledWith('c-2', 2027);
  });

  it('dokumen yang diajukan mengunci tambah dan hapus', async () => {
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue(daftar('diajukan'));
    gambarLayar('aset', profil({ peran: ['amf'] }), 'diajukan');
    expect(await screen.findByText(/item aset tidak dapat ditambah/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Tambah item aset' })).not.toBeInTheDocument();
  });
});
