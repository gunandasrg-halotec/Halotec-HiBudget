/**
 * PB-04 — pemilih tahun anggaran pada bilah atas (mockup v1.0 rev. 1, FR-01, K-20, K-24):
 * daftar tahun beserta statusnya, layar mengikuti tahun terpilih, tahun Ditutup hanya-baca
 * dengan "Buka kembali" khusus Direktur, dan angka satu tahun tidak bocor ke tahun lain.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan, RingkasanTahun } from '../api';
import { pilihTahun } from '../tataletak/tahun-terpilih';
import { gambarLayar, profil } from './uji-bantu';

const TAHUN: RingkasanTahun[] = [
  { id: 't-26', year: 2026, status: 'ditutup', openingCash: '0.00', aktif: false, versiBerlaku: 1 },
  { id: 't-27', year: 2027, status: 'berlaku', openingCash: '0.00', aktif: true, versiBerlaku: 1 },
  {
    id: 't-28',
    year: 2028,
    status: 'penyusunan',
    openingCash: '0.00',
    aktif: false,
    versiBerlaku: null,
  },
];

const TANPA_HAK = { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false };

function dok(year: number, ubah: Partial<RingkasanAnggaranTahunan> = {}): RingkasanAnggaranTahunan {
  const ditutup = year === 2026;
  return {
    id: `d-${year}`,
    year,
    version: 1,
    status: ditutup ? 'ditutup' : 'berlaku',
    statusTampil: ditutup ? 'ditutup' : 'berlaku',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: ditutup ? '2026-12-13T04:00:00.000Z' : null,
    catatanBukaKembali: null,
    catatanTolak: null,
    hak: { ...TANPA_HAK, bukaKembali: ditutup },
    cakupan: 'all',
    ...ubah,
  };
}

beforeEach(() => pilihTahun(null));
afterEach(() => {
  pilihTahun(null);
  vi.restoreAllMocks();
});

describe('PB-04 pemilih tahun anggaran', () => {
  it('menampilkan daftar tahun beserta statusnya; bawaan tahun aktif', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockImplementation((y) => Promise.resolve(dok(y)));
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }), 'berlaku', TAHUN);

    const pemilih = await screen.findByRole('combobox', { name: 'Tahun anggaran' });
    expect(pemilih).toHaveValue('2027');
    expect(
      within(pemilih)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['2026 — Ditutup', '2027 — Berlaku', '2028 — Penyusunan']);
  });

  it('Direktur memilih tahun Ditutup lalu dapat membukanya kembali', async () => {
    const ambil = vi
      .spyOn(api, 'ambilAnggaranTahunan')
      .mockImplementation((y) => Promise.resolve(dok(y)));
    const buka = vi.spyOn(api, 'bukaKembaliAnggaranTahunan').mockResolvedValue(
      dok(2026, {
        status: 'berlaku',
        statusTampil: 'berlaku',
        ditutup: null,
        hak: { ...TANPA_HAK, isi: true, tutup: true },
      }),
    );
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }), 'berlaku', TAHUN);

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Tahun anggaran' }),
      '2026',
    );
    await waitFor(() => expect(ambil).toHaveBeenCalledWith(2026));
    await userEvent.click(await screen.findByRole('button', { name: 'Buka kembali' }));
    await userEvent.type(
      await screen.findByLabelText('Alasan membuka kembali (wajib)'),
      'Koreksi biaya',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(buka).toHaveBeenCalledWith(2026, 'Koreksi biaya');
  });

  it('peran lain tidak melihat tombol Buka kembali pada tahun Ditutup', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockImplementation((y) =>
      Promise.resolve(dok(y, y === 2026 ? { hak: TANPA_HAK } : {})),
    );
    gambarLayar('tahunan', profil({ peran: ['amf'] }), 'berlaku', TAHUN);

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Tahun anggaran' }),
      '2026',
    );
    expect((await screen.findAllByText(/Ditutup|ditutup/)).length).toBeGreaterThan(0);
    await waitFor(() => expect(api.ambilAnggaranTahunan).toHaveBeenCalledWith(2026));
    expect(screen.queryByRole('button', { name: 'Buka kembali' })).toBeNull();
  });

  it('berpindah tahun tidak membocorkan angka tahun lain: kunci permintaan mengikuti tahun', async () => {
    const ambil = vi
      .spyOn(api, 'ambilAnggaranTahunan')
      .mockImplementation((y) =>
        Promise.resolve(dok(y, { catatanTolak: `Catatan khusus tahun ${y}` })),
      );
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }), 'berlaku', TAHUN);

    expect(await screen.findByText(/Catatan khusus tahun 2027/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tahun anggaran' }), '2026');
    expect(await screen.findByText(/Catatan khusus tahun 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/Catatan khusus tahun 2027/)).toBeNull();
    expect(ambil).toHaveBeenCalledWith(2027);
    expect(ambil).toHaveBeenCalledWith(2026);
  });
});
