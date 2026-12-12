/** Uji layar Aturan Waktu Kas (US-18, FR-17a, FR-18, RUL-06). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { DaftarAturan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

const DAFTAR: DaftarAturan = {
  aturan: [
    {
      id: 'r-1',
      label: 'Gaji karyawan',
      timing: 'ini_w4',
      isCapex: false,
      sort: 1,
      akun: [{ id: 'a-1', code: '5-30100', name: 'Gaji' }],
    },
    {
      id: 'r-2',
      label: 'Pembelian aset / CAPEX',
      timing: 'ini_w2',
      isCapex: true,
      sort: 2,
      akun: [],
    },
  ],
  belumTercakup: [{ id: 'a-9', code: '6-99000', name: 'Beban Konsultan' }],
  ganda: [],
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, 'ambilAturanKas').mockResolvedValue(DAFTAR);
  vi.spyOn(api, 'ambilAturanTagih').mockResolvedValue({
    tahun: 2027,
    aturan: [
      { category: 'carry_over', timing: 'nxt_w2' },
      { category: 'contracted', timing: 'nxt_w3' },
      { category: 'committed', timing: 'nxt_w3' },
      { category: 'leads', timing: 'nxt_w4' },
    ],
  });
  vi.spyOn(api, 'ambilAkun').mockResolvedValue({ sinkronTerakhir: null, akun: [] });
});
afterEach(() => {
  window.location.hash = '';
});

describe('layar Aturan Waktu Kas', () => {
  it('memperingatkan akun biaya yang belum tercakup (RUL-06)', async () => {
    gambarLayar('aturan', profil());
    expect(await screen.findByText('1 akun biaya belum tercakup aturan.')).toBeInTheDocument();
    expect(screen.getByText('6-99000')).toBeInTheDocument();
  });

  it('AMF mengubah waktu bayar dan waktu tagih', async () => {
    gambarLayar('aturan', profil());
    const ubah = vi
      .spyOn(api, 'ubahAturanKas')
      .mockResolvedValue({ ...DAFTAR.aturan[0]!, timing: 'ini_w3' });
    const tagih = vi.spyOn(api, 'ubahAturanTagih').mockResolvedValue({ tahun: 2027, aturan: [] });
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Waktu bayar Gaji karyawan' }),
      'ini_w3',
    );
    expect(ubah).toHaveBeenCalledWith('r-1', { timing: 'ini_w3' });
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Waktu tagih Leads' }),
      'nxt_rata',
    );
    expect(tagih).toHaveBeenCalledWith(2027, 'leads', 'nxt_rata');
  });

  it('menghapus aturan setelah peringatan jumlah akun; aturan CAPEX tidak dapat dihapus', async () => {
    gambarLayar('aturan', profil());
    const hapus = vi.spyOn(api, 'hapusAturanKas').mockResolvedValue({ akunTerdampak: 1 });
    const capex = (await screen.findByText('Pembelian aset / CAPEX')).closest('tr')!;
    expect(within(capex).queryByRole('button', { name: 'Hapus' })).not.toBeInTheDocument();
    const gaji = screen.getByText('Gaji karyawan').closest('tr')!;
    await userEvent.click(within(gaji).getByRole('button', { name: 'Hapus' }));
    expect(screen.getByText(/1 akun yang tercakup aturan ini/)).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Hapus' }),
    );
    expect(hapus).toHaveBeenCalledWith('r-1');
  });

  it('GAF Manajer hanya melihat', async () => {
    gambarLayar('aturan', profil({ peran: ['gaf'] }));
    expect(
      await screen.findByRole('combobox', { name: 'Waktu bayar Gaji karyawan' }),
    ).toBeDisabled();
    expect(screen.queryByRole('button', { name: '+ Tambah aturan' })).not.toBeInTheDocument();
    expect(screen.getByText(/Hanya Asisten Manajer Finance/)).toBeInTheDocument();
  });
});
