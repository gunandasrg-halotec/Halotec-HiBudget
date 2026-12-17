/** Uji memo bawaan pada tab Kas Tahunan (US-41, FR-14g, RUL-11, BR-19, BR-20). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { KasTahunan, RingkasanAnggaranTahunan } from '../api';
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

const piutang = [
  '340000000.00',
  '240000000.00',
  ...Array.from({ length: 10 }, () => '240000000.00'),
];
const hutang = [...Array.from({ length: 11 }, () => '0.00'), '56700000.00'];

async function buka(memo: KasTahunan['memo']) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kasTahunanKosong({ memo }));
  gambarLayar('tahunan', profil({ peran: ['gaf'] }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Kas Tahunan' }));
  await screen.findByText('A. SALDO AWAL KAS');
}

afterEach(() => vi.restoreAllMocks());

describe('Memo kas tahunan (US-41)', () => {
  it('baris memo piutang dan hutang menampilkan deret dari API', async () => {
    await buka({ piutang, piutangAwal: '400000000.00', hutang, bawaanTahunLalu: null });
    const p = screen.getByText(/Piutang akhir bulan/).closest('tr')!;
    expect(
      within(p).getByText('Piutang awal 400.000.000 + invoice − penagihan'),
    ).toBeInTheDocument();
    expect(within(p).getByText('340.000.000')).toBeInTheDocument();
    expect(within(p).getAllByText('240.000.000')).toHaveLength(11);
    const h = screen.getByText(/Hutang & kewajiban akhir tahun — dibayar 2028/).closest('tr')!;
    expect(
      within(h).getByText('Biaya Des 2027 yang jatuh tempo 2028 (Aturan Waktu Kas)'),
    ).toBeInTheDocument();
    expect(within(h).getByText('56.700.000')).toBeInTheDocument();
    expect(screen.queryByText(/Bawaan dari/)).not.toBeInTheDocument();
  });

  it('menampilkan bawaan Desember dokumen tahun lalu (BR-20)', async () => {
    await buka({
      piutang,
      piutangAwal: '1234500000.00',
      hutang,
      bawaanTahunLalu: { piutang: '1234500000.00', hutang: '56700000.00' },
    });
    expect(
      screen.getByText('Bawaan dari 2026: piutang Rp 1.234.500.000 · hutang Rp 56.700.000'),
    ).toBeInTheDocument();
  });
});
