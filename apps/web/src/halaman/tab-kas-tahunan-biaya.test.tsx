/** Uji D2/D3 hasil hitung pada tab Kas Tahunan (US-40, RUL-05, RUL-06, RUL-09). */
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

const bulan = (jan: string) => [jan, ...Array.from({ length: 11 }, () => '0.00')];

const hitung = (label: string, keterangan: string, jan: string): BarisKas => ({
  id: null,
  label,
  sumber: 'anggaran',
  keterangan,
  dapatDiisi: false,
  dapatDihapus: false,
  refType: null,
  refId: null,
  bulan: bulan(jan),
  total: jan,
});

function kas() {
  const k = kasTahunanKosong({ bolehIsi: true });
  k.bagian[4] = {
    ...k.bagian[4]!,
    label: 'D2. Pembayaran biaya tahun berjalan (2027)',
    keterangan: 'Anggaran tahunan · Aturan Waktu Kas',
    peringatan: ['1 akun beranggaran tanpa Aturan Waktu Kas tidak dihitung (6-99000)'],
    baris: [
      hitung('Gaji karyawan (5-3xxxx, 6-41/42/43)', 'Bulan berjalan · minggu 4', '50000000.00'),
    ],
    bulan: bulan('50000000.00'),
    total: '50000000.00',
  };
  k.bagian[5] = {
    ...k.bagian[5]!,
    label: 'D3. CAPEX — perolehan aset',
    keterangan: 'Tab CAPEX',
    baris: [hitung('CAPEX — perolehan aset', 'Bulan berjalan · minggu 2', '7000000.00')],
    bulan: bulan('7000000.00'),
    total: '7000000.00',
  };
  return k;
}

afterEach(() => vi.restoreAllMocks());

describe('Tab Kas Tahunan — D2/D3 hasil hitung (US-40)', () => {
  it('baris aturan D2 tampil tanpa sel isian; peringatan RUL-06 tampil; D3 tanpa rincian', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
    vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kas());
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('tab', { name: 'Kas Tahunan' }));
    await screen.findByText('A. SALDO AWAL KAS');

    const d2 = screen.getByText(/D2\. Pembayaran biaya/).closest('tr')!;
    expect(
      within(d2).getByText(/1 akun beranggaran tanpa Aturan Waktu Kas tidak dihitung \(6-99000\)/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /D2\. Pembayaran biaya/ }));
    const gaji = screen.getByText('Gaji karyawan (5-3xxxx, 6-41/42/43)').closest('tr')!;
    expect(within(gaji).getByText('Bulan berjalan · minggu 4')).toBeInTheDocument();
    expect(within(gaji).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(gaji).queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(within(gaji).getAllByText('50.000.000').length).toBeGreaterThan(0);

    expect(screen.queryByRole('button', { name: /D3\. CAPEX/ })).not.toBeInTheDocument();
    const d3 = screen.getByText('D3. CAPEX — perolehan aset').closest('tr')!;
    expect(within(d3).getAllByText('7.000.000').length).toBeGreaterThan(0);
  });
});
