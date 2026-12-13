/** Uji impor/ekspor Excel anggaran tahunan (US-67, FR-13). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { HasilImporExcel, RingkasanAnggaranTahunan } from '../api';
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
    hak: { isi, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
  };
}

const SAH: HasilImporExcel = {
  diterapkan: false,
  lembar: [{ nama: 'Pendapatan', baris: 4, selBerubah: 2 }],
  totalSelBerubah: 2,
  galat: [],
  peringatan: [],
  contoh: [
    {
      lembar: 'Pendapatan',
      akun: '4-10000',
      nama: 'Autogate System Sales',
      kategori: 'Leads',
      bulan: 'Maret',
      lama: '0.00',
      baru: '30000000.00',
    },
  ],
};

afterEach(() => vi.restoreAllMocks());

const berkas = () =>
  new File([new Uint8Array([80, 75, 3, 4])], 'anggaran.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

describe('Impor/ekspor Excel anggaran tahunan', () => {
  it('memeriksa berkas, menampilkan pratinjau, lalu menerapkan', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    const impor = vi
      .spyOn(api, 'imporExcelAnggaran')
      .mockImplementation((_y, _i, terapkan) => Promise.resolve({ ...SAH, diterapkan: terapkan }));
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Impor Excel' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.upload(within(dialog).getByLabelText('Berkas Excel (.xlsx)'), berkas());
    expect(await within(dialog).findByText(/Berkas sah/)).toBeInTheDocument();
    expect(within(dialog).getByText(/4-10000 Autogate System Sales — Leads/)).toBeInTheDocument();
    expect(impor).toHaveBeenCalledWith(2027, expect.any(String), false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Terapkan impor' }));
    await waitFor(() => expect(impor).toHaveBeenCalledWith(2027, expect.any(String), true));
    expect(await screen.findByText('Impor Excel selesai — 2 sel diperbarui')).toBeInTheDocument();
  });

  it('galat per baris menonaktifkan Terapkan impor', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    vi.spyOn(api, 'imporExcelAnggaran').mockResolvedValue({
      ...SAH,
      galat: [{ lembar: 'HPP', baris: 7, pesan: 'Akun 9-99999 tidak ada pada daftar akun.' }],
    });
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Impor Excel' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.upload(within(dialog).getByLabelText('Berkas Excel (.xlsx)'), berkas());
    expect(await within(dialog).findByText(/HPP baris 7: Akun 9-99999/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Terapkan impor' })).toBeDisabled();
  });

  it('Ekspor Excel memanggil API ekspor; pelihat tanpa hak isi tidak melihat Impor', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok(false));
    const ekspor = vi
      .spyOn(api, 'ambilExcelAnggaran')
      .mockResolvedValue({ blob: new Blob(['x']), nama: 'Anggaran-Tahunan-2027-v1.xlsx' });
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() });
    gambarLayar('tahunan', profil({ peran: ['ama'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ekspor Excel' }));
    await waitFor(() => expect(ekspor).toHaveBeenCalledWith(2027));
    expect(screen.queryByRole('button', { name: 'Impor Excel' })).not.toBeInTheDocument();
  });
});
