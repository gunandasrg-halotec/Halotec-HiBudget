/** Uji baris manual B3/D4 tab Kas Tahunan (US-38, FR-14e bag. 3, FR-14f bag. 4). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { BarisKas, RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, kasTahunanKosong, profil } from './uji-bantu';

const dok: RingkasanAnggaranTahunan = {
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
  cakupan: 'all',
};

const nol = Array.from({ length: 12 }, () => '0.00');

const baris = (sisa: Partial<BarisKas>): BarisKas => ({
  id: null,
  label: '',
  sumber: 'manual',
  keterangan: 'Manual',
  dapatDiisi: true,
  dapatDihapus: true,
  refType: null,
  refId: null,
  bulan: nol,
  total: '0.00',
  ...sisa,
});

function kas(bolehIsi: boolean) {
  const d = kasTahunanKosong({ bolehIsi });
  const b3 = d.bagian.findIndex((b) => b.kode === 'B3');
  d.bagian[b3] = {
    ...d.bagian[b3]!,
    label: 'B3. Penerimaan lain',
    baris: [
      baris({
        label: 'Bunga bank (8-10000)',
        sumber: 'anggaran',
        keterangan: 'Anggaran tahunan',
        dapatDiisi: false,
        dapatDihapus: false,
      }),
      baris({ id: 'l-b3', label: 'Penjualan aset' }),
    ],
  };
  const d4 = d.bagian.findIndex((b) => b.kode === 'D4');
  d.bagian[d4] = { ...d.bagian[d4]!, label: 'D4. Pajak & setoran lain' };
  return d;
}

afterEach(() => vi.restoreAllMocks());

async function buka(peran: string, bolehIsi: boolean) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  const ambil = vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kas(bolehIsi));
  gambarLayar('tahunan', profil({ peran: [peran] }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Kas Tahunan' }));
  await screen.findByText('A. SALDO AWAL KAS');
  return ambil;
}

describe('Tab Kas Tahunan — baris manual B3/D4 (US-38)', () => {
  it('tanpa hak isi: tidak ada "+ baris" maupun tombol hapus; bunga bank tampil di B3', async () => {
    await buka('gaf', false);
    expect(screen.queryByRole('button', { name: /^Tambah baris/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /B3\. Penerimaan lain/ }));
    expect(screen.getByText('Bunga bank (8-10000)')).toBeInTheDocument();
    expect(screen.getByText('Penjualan aset')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hapus baris/ })).not.toBeInTheDocument();
  });

  it('AMF menambah baris D4 lewat modal; bagian D4 terbuka setelahnya', async () => {
    const ambil = await buka('amf', true);
    expect(screen.getByRole('button', { name: 'Tambah baris B3' })).toBeInTheDocument();
    const tambah = vi
      .spyOn(api, 'tambahBarisKas')
      .mockResolvedValue(baris({ id: 'l-d4', label: 'Setoran PPh Badan' }));
    const sesudah = kas(true);
    const i = sesudah.bagian.findIndex((b) => b.kode === 'D4');
    sesudah.bagian[i]!.baris = [baris({ id: 'l-d4', label: 'Setoran PPh Badan' })];
    ambil.mockResolvedValue(sesudah);

    await userEvent.click(screen.getByRole('button', { name: 'Tambah baris D4' }));
    const modal = screen.getByRole('dialog', { name: 'Tambah baris pajak / setoran lain' });
    await userEvent.click(within(modal).getByRole('button', { name: 'Tambah' }));
    expect(within(modal).getByText('Uraian wajib diisi.')).toBeInTheDocument();
    expect(tambah).not.toHaveBeenCalled();

    await userEvent.type(within(modal).getByLabelText('Uraian'), 'Setoran PPh Badan');
    await userEvent.click(within(modal).getByRole('button', { name: 'Tambah' }));
    expect(tambah).toHaveBeenCalledWith(2027, { section: 'D4', label: 'Setoran PPh Badan' });
    expect(await screen.findByText('Setoran PPh Badan')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /D4\. Pajak/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // Baris baru langsung dapat diisi jadwalnya.
    expect(screen.getByLabelText('Setoran PPh Badan Jan')).toBeEnabled();
  });

  it('AMF menghapus baris manual setelah konfirmasi; baris hasil hitung tanpa tombol hapus', async () => {
    await buka('amf', true);
    const hapus = vi.spyOn(api, 'hapusBarisKas').mockResolvedValue({ dihapus: 'l-b3' });
    await userEvent.click(screen.getByRole('button', { name: /B3\. Penerimaan lain/ }));
    expect(
      screen.queryByRole('button', { name: 'Hapus baris Bunga bank (8-10000)' }),
    ).not.toBeInTheDocument();

    const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    await userEvent.click(screen.getByRole('button', { name: 'Hapus baris Penjualan aset' }));
    expect(konfirmasi).toHaveBeenCalled();
    expect(hapus).not.toHaveBeenCalled();

    konfirmasi.mockReturnValueOnce(true);
    await userEvent.click(screen.getByRole('button', { name: 'Hapus baris Penjualan aset' }));
    expect(hapus).toHaveBeenCalledWith(2027, 'l-b3');
  });
});
