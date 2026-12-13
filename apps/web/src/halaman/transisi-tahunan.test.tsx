/** Uji tombol transisi status Anggaran Tahunan (US-28, US-29, API-17, FR-14j). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(ubah: Partial<RingkasanAnggaranTahunan> = {}): RingkasanAnggaranTahunan {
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
    ...ubah,
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Ajukan untuk persetujuan (US-28)', () => {
  it('AMF mengajukan; status berubah menjadi Menunggu GAF Manajer dan tabel terkunci', async () => {
    const ambil = vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    const diajukan = dok({
      status: 'diajukan',
      statusTampil: 'menunggu_gaf',
      diajukan: '2026-12-13T02:00:00.000Z',
      hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    });
    const ajukan = vi.spyOn(api, 'ajukanAnggaranTahunan').mockResolvedValue(diajukan);
    gambarLayar('tahunan', profil({ peran: ['amf'] }));

    const tombol = await screen.findByRole('button', { name: 'Ajukan untuk persetujuan' });
    ambil.mockResolvedValue(diajukan);
    await userEvent.click(tombol);
    expect(ajukan).toHaveBeenCalledWith(2027);
    expect(await screen.findByText('Diajukan ke GAF Manajer (tahap 1)')).toBeInTheDocument();
    expect(await screen.findByText(/Tabel terkunci — menunggu keputusan/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajukan untuk persetujuan' })).toBeNull();
  });

  it('tombol tidak tampil tanpa hak ajukan', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({ hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false } }),
    );
    gambarLayar('tahunan', profil({ peran: ['gaf'] }));
    expect(await screen.findByText('Versi 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajukan untuk persetujuan' })).toBeNull();
  });
});

describe('Catatan penolakan (US-29, BR-07)', () => {
  it('dokumen yang ditolak menampilkan alasan penolakan sebelumnya', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({ catatanTolak: 'Biaya marketing terlalu tinggi.' }),
    );
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    expect(await screen.findByText('Catatan penolakan sebelumnya:')).toBeInTheDocument();
    expect(screen.getByText(/Biaya marketing terlalu tinggi\./)).toBeInTheDocument();
  });

  it('tanpa penolakan, catatan tidak tampil', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    expect(await screen.findByText('Versi 1')).toBeInTheDocument();
    expect(screen.queryByText('Catatan penolakan sebelumnya:')).toBeNull();
  });
});
