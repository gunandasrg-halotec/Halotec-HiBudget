/** Uji tombol tarik piutang & hutang dari Jurnal pada tab Kas Tahunan (US-36, API-21). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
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

const TOMBOL = 'Tarik piutang & hutang dari Jurnal';

afterEach(() => vi.restoreAllMocks());

async function buka(peran: string, bolehIsi: boolean) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok);
  const ambil = vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kasTahunanKosong({ bolehIsi }));
  gambarLayar('tahunan', profil({ peran: [peran] }));
  await userEvent.click(await screen.findByRole('tab', { name: 'Kas Tahunan' }));
  await screen.findByText('A. SALDO AWAL KAS');
  return ambil;
}

describe('Tab Kas Tahunan — tarik piutang dari Jurnal (US-36)', () => {
  it('tidak tampil tanpa hak isi', async () => {
    await buka('gaf', false);
    expect(screen.queryByRole('button', { name: TOMBOL })).not.toBeInTheDocument();
  });

  it('AMF menarik piutang: API-21 dipanggil, data disegarkan, ringkasan ditampilkan', async () => {
    const ambil = await buka('amf', true);
    const tarik = vi.spyOn(api, 'tarikAgingKas').mockResolvedValue({
      piutang: {
        potret: '2026-11-30',
        ditambah: 2,
        diperbarui: 1,
        dihapus: 0,
        total: 3,
        sisa: '420000000.00',
      },
    });
    const sebelum = ambil.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: TOMBOL }));
    expect(tarik).toHaveBeenCalledWith(2027);
    expect(
      await screen.findByText(
        'Piutang per 30 November 2026: 3 baris (sisa 420,0 jt) — 2 ditambah, 1 diperbarui, 0 dihapus.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(ambil.mock.calls.length).toBeGreaterThan(sebelum));
  });

  it('galat API ditampilkan sebagai toast', async () => {
    await buka('amf', true);
    vi.spyOn(api, 'tarikAgingKas').mockRejectedValue(
      new api.GalatApi(422, 'ERR-04', 'Belum ada data piutang terbuka dari Jurnal.'),
    );
    await userEvent.click(screen.getByRole('button', { name: TOMBOL }));
    expect(
      await screen.findByText('Belum ada data piutang terbuka dari Jurnal.'),
    ).toBeInTheDocument();
  });
});
