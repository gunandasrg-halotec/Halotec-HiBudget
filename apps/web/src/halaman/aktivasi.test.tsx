/** Uji layar aktivasi akun (US-07, FR-44d). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App, tokenAktivasi } from '../App';
import * as api from '../api';
import { GalatApi } from '../api';

const TOKEN = 'a'.repeat(64);

function gambar() {
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={klien}>
      <App />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.location.hash = `#/aktivasi?token=${TOKEN}`;
  vi.spyOn(api, 'ambilSaya').mockRejectedValue(new GalatApi(401, 'ERR-01', 'Belum masuk.'));
  vi.spyOn(api, 'perbaruiSesi').mockRejectedValue(new GalatApi(401, 'ERR-01', 'Sesi berakhir.'));
});

afterEach(() => {
  window.location.hash = '';
  vi.restoreAllMocks();
});

describe('tokenAktivasi', () => {
  it('mengambil token dari jalur aktivasi saja', () => {
    expect(tokenAktivasi('#/aktivasi?token=abc')).toBe('abc');
    expect(tokenAktivasi('#/dasbor?token=abc')).toBeNull();
    expect(tokenAktivasi('#/aktivasi')).toBeNull();
    expect(tokenAktivasi('')).toBeNull();
  });
});

describe('HalamanAktivasi', () => {
  it('menyapa pengguna yang diundang dan meminta kata sandi dua kali', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({
      sah: true,
      nama: 'Staff Finance Medan',
      email: 'staff.mdn@halotec.co.id',
      tujuan: 'undangan',
    });

    gambar();

    expect(await screen.findByText(/Staff Finance Medan/)).toBeInTheDocument();
    expect(screen.getByLabelText('Kata sandi baru')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Ulangi kata sandi')).toBeInTheDocument();
  });

  it('mengatur tombol mata tiap isian sendiri-sendiri (US-69)', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({
      sah: true,
      nama: 'Staff Finance Medan',
      email: 'staff.mdn@halotec.co.id',
      tujuan: 'undangan',
    });
    gambar();
    const baru = await screen.findByLabelText('Kata sandi baru');
    const ulangi = screen.getByLabelText('Ulangi kata sandi');
    const tombol = screen.getAllByRole('button', { name: 'Tampilkan kata sandi' });
    expect(tombol).toHaveLength(2);
    await userEvent.click(tombol[0]!);
    expect(baru).toHaveAttribute('type', 'text');
    expect(ulangi).toHaveAttribute('type', 'password');
  });

  it('menolak kata sandi yang berbeda tanpa memanggil API', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({
      sah: true,
      nama: 'Staff Finance Medan',
      email: 'staff.mdn@halotec.co.id',
      tujuan: 'undangan',
    });
    const aktifkan = vi.spyOn(api, 'aktifkanAkun');

    gambar();
    await userEvent.type(await screen.findByLabelText('Kata sandi baru'), 'KataSandiSaya2026');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi'), 'KataSandiLain2026');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan dan aktifkan' }));

    expect(await screen.findByRole('note')).toHaveTextContent('belum sama');
    expect(aktifkan).not.toHaveBeenCalled();
  });

  it('menolak kata sandi di bawah 12 karakter tanpa memanggil API', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({
      sah: true,
      nama: 'Staff Finance Medan',
      email: 'staff.mdn@halotec.co.id',
      tujuan: 'undangan',
    });
    const aktifkan = vi.spyOn(api, 'aktifkanAkun');

    gambar();
    await userEvent.type(await screen.findByLabelText('Kata sandi baru'), 'pendek');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi'), 'pendek');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan dan aktifkan' }));

    expect(await screen.findByRole('note')).toHaveTextContent('minimal 12 karakter');
    expect(aktifkan).not.toHaveBeenCalled();
  });

  it('menyimpan kata sandi lalu mengantar ke layar masuk', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({
      sah: true,
      nama: 'Staff Finance Medan',
      email: 'staff.mdn@halotec.co.id',
      tujuan: 'undangan',
    });
    const aktifkan = vi
      .spyOn(api, 'aktifkanAkun')
      .mockResolvedValue({ aktif: true, email: 'staff.mdn@halotec.co.id' });

    gambar();
    await userEvent.type(await screen.findByLabelText('Kata sandi baru'), 'KataSandiSaya2026');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi'), 'KataSandiSaya2026');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan dan aktifkan' }));

    expect(aktifkan).toHaveBeenCalledWith(TOKEN, 'KataSandiSaya2026');
    await userEvent.click(await screen.findByRole('button', { name: 'Masuk sekarang' }));
    expect(await screen.findByRole('button', { name: 'Masuk' })).toBeInTheDocument();
  });

  it('menjelaskan tautan kedaluwarsa dan tidak menampilkan borang', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({ sah: false, sebab: 'kedaluwarsa' });

    gambar();

    expect(await screen.findByRole('note')).toHaveTextContent('lewat masa berlakunya');
    expect(screen.queryByLabelText('Kata sandi baru')).not.toBeInTheDocument();
  });

  it('menjelaskan tautan yang sudah dipakai', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({ sah: false, sebab: 'sudah-dipakai' });

    gambar();

    expect(await screen.findByRole('note')).toHaveTextContent('sudah pernah dipakai');
  });
});

describe('Setel ulang kata sandi (US-08)', () => {
  it('memakai titik akhir setel ulang dan mengingatkan sesi berakhir', async () => {
    vi.spyOn(api, 'periksaUndangan').mockResolvedValue({
      sah: true,
      nama: 'Staff Finance Medan',
      email: 'staff.mdn@halotec.co.id',
      tujuan: 'setel_ulang',
    });
    const setelUlang = vi
      .spyOn(api, 'setelUlangKataSandi')
      .mockResolvedValue({ aktif: true, email: 'staff.mdn@halotec.co.id' });
    const aktifkan = vi.spyOn(api, 'aktifkanAkun');

    gambar();
    expect(
      await screen.findByText(/sesi Anda yang sedang berjalan akan berakhir/),
    ).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Kata sandi baru'), 'KataSandiSaya2026');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi'), 'KataSandiSaya2026');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan dan aktifkan' }));

    expect(setelUlang).toHaveBeenCalledWith(TOKEN, 'KataSandiSaya2026');
    expect(aktifkan).not.toHaveBeenCalled();
    expect(await screen.findByText(/Kata sandi lama tidak berlaku lagi/)).toBeInTheDocument();
  });
});
