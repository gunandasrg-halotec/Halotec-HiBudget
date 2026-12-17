/** Uji layar Anggaran Tahunan (US-19, FR-06, FR-14a, BR-02). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(sisa: Partial<RingkasanAnggaranTahunan> = {}): RingkasanAnggaranTahunan {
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
    hak: { isi: true, ajukan: true, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
    ...sisa,
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Layar Anggaran Tahunan', () => {
  it('menampilkan versi, status, alur, dan tab Laba Rugi lebih dulu', async () => {
    const ambil = vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    expect(
      await screen.findByRole('heading', { name: 'Anggaran Tahunan 2027' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Versi 1')).toBeInTheDocument();
    expect(screen.getByText('Draf')).toBeInTheDocument();
    expect(
      screen.getByText(/Asisten Manajer Finance → GAF Manajer → Direktur/),
    ).toBeInTheDocument();
    expect(ambil).toHaveBeenCalledWith(2027);
    const tab = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tab).toEqual([
      'Laba Rugi',
      'Kas Tahunan',
      'Target Penjualan',
      'HPP',
      'Beban Operasional',
      'Lain-lain',
      'CAPEX',
    ]);
    expect(screen.getByRole('tab', { name: 'Laba Rugi' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/Tab ini hanya menampilkan hasil/)).toBeInTheDocument();
  });

  it('berpindah tab dan menunjukkan catatan pengisian', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    vi.spyOn(api, 'ambilItemCapex').mockResolvedValue({
      tahun: 2027,
      dokumen: { id: 'd-1', version: 1, status: 'draf' },
      item: [],
      total: '0.00',
    });
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    await userEvent.click(await screen.findByRole('tab', { name: 'CAPEX' }));
    expect(screen.getByText('Pengisian anggaran.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Kas Tahunan' }));
    expect(screen.queryByText('Pengisian anggaran.')).not.toBeInTheDocument();
    expect(await screen.findByText('A. SALDO AWAL KAS')).toBeInTheDocument();
  });

  it('mengunci tabel saat dokumen menunggu persetujuan', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({
        status: 'diajukan',
        statusTampil: 'menunggu_gaf',
        hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
      }),
    );
    gambarLayar('tahunan', profil({ peran: ['amf'] }), 'diajukan');
    expect(await screen.findByText(/Tabel terkunci/)).toBeInTheDocument();
  });

  it('memberi tahu staf cakupan lokasi', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok({ cakupan: 'medan' }));
    gambarLayar('tahunan', profil({ peran: ['staff_mdn'], cakupan: 'medan' }));
    expect(await screen.findByText('Medan')).toBeInTheDocument();
    expect(screen.getByText(/Baris lain terkunci/)).toBeInTheDocument();
  });

  it('menandai dokumen yang sudah ditutup', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({
        status: 'ditutup',
        statusTampil: 'ditutup',
        hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
      }),
    );
    gambarLayar('tahunan', profil({ peran: ['dir'] }), 'ditutup');
    expect(await screen.findByText('Ditutup dan terkunci.')).toBeInTheDocument();
  });
});
