/** Uji tab Laba Rugi (US-23, FR-07, FR-14b, RUL-01…RUL-03). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, labaRugiKosong, profil } from './uji-bantu';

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

function d(jan: string, feb = '0.00') {
  const bulan = Array.from({ length: 12 }, () => '0.00');
  bulan[0] = jan;
  bulan[1] = feb;
  return { bulan, total: (Number(jan) + Number(feb)).toFixed(2) };
}

const LR = labaRugiKosong({
  pendapatan: {
    akun: [{ code: '4-10000', name: 'Autogate System Sales', ...d('1250000000.00') }],
    total: d('1250000000.00'),
  },
  hpp: {
    kelompok: [
      {
        code: '5-30000',
        name: 'Wages and Salaries',
        ...d('400000000.00'),
        akun: [{ code: '5-31100', name: 'BPAD Medan Salaries', ...d('400000000.00') }],
      },
    ],
    total: d('400000000.00'),
  },
  labaKotor: d('850000000.00'),
  opex: { kelompok: [], total: d('300000000.00', '300000000.00') },
  labaOperasional: d('550000000.00', '-300000000.00'),
  labaSebelumPajak: d('580000000.00', '-300000000.00'),
  capex: d('700000000.00'),
});

afterEach(() => vi.restoreAllMocks());

async function buka() {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  const ambil = vi.spyOn(api, 'ambilLabaRugi').mockResolvedValue(LR);
  gambarLayar('tahunan', profil({ peran: ['amf'] }));
  await screen.findByText('Autogate System Sales');
  return ambil;
}

describe('Tab Laba Rugi', () => {
  it('menampilkan susunan IS (Rp) dengan subtotal, laba, dan memo CAPEX', async () => {
    const ambil = await buka();
    expect(ambil).toHaveBeenCalledWith(2027);
    for (const t of [
      'PENJUALAN (4-00000)',
      'TOTAL PENJUALAN',
      'TOTAL HARGA POKOK PENJUALAN',
      'LABA (RUGI) KOTOR',
      'LABA (RUGI) OPERASIONAL',
      'LABA (RUGI) SEBELUM PAJAK',
      'MEMO — DI LUAR LABA RUGI',
      'CAPEX (perolehan aset)',
    ]) {
      expect(screen.getByText(t)).toBeInTheDocument();
    }
    const lk = screen.getByText('LABA (RUGI) KOTOR').closest('tr')!;
    expect(lk).toHaveClass('sorot');
    expect(within(lk).getAllByText('850.000.000')).toHaveLength(2);
    const capex = screen.getByText('CAPEX (perolehan aset)').closest('tr')!;
    expect(within(capex).getAllByText('700.000.000')).toHaveLength(2);
  });

  it('nilai negatif ditandai merah', async () => {
    await buka();
    const lbt = screen.getByText('LABA (RUGI) SEBELUM PAJAK').closest('tr')!;
    const negatif = within(lbt).getByText('-300.000.000');
    expect(negatif.closest('td')).toHaveClass('text-bahaya');
  });

  it('kelompok tertutup lebih dulu dan dapat dibuka', async () => {
    await buka();
    expect(screen.queryByText('BPAD Medan Salaries')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Wages and Salaries/ }));
    expect(screen.getByText('BPAD Medan Salaries')).toBeInTheDocument();
  });

  it('tautan pada catatan memindahkan ke tab isian', async () => {
    await buka();
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue({
      tahun: 2027,
      dokumen: null,
      item: [],
      total: '0.00',
    });
    const catatan = screen.getByText(/Tab ini hanya menampilkan hasil/).closest('[role="note"]')!;
    await userEvent.click(within(catatan as HTMLElement).getByRole('button', { name: 'CAPEX' }));
    expect(screen.getByRole('tab', { name: 'CAPEX' })).toHaveAttribute('aria-selected', 'true');
  });
});
