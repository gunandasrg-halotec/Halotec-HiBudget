/** Uji layar masuk dan gerbang sesi (US-06, FR-44). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import { GalatApi } from '../api';

function gambar() {
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={klien}>
      <App />
    </QueryClientProvider>,
  );
}

function tanpaSesi() {
  vi.spyOn(api, 'ambilSaya').mockRejectedValue(new GalatApi(401, 'ERR-01', 'Belum masuk.'));
  vi.spyOn(api, 'perbaruiSesi').mockRejectedValue(new GalatApi(401, 'ERR-01', 'Sesi berakhir.'));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Gerbang sesi', () => {
  it('menampilkan layar masuk saat belum ada sesi', async () => {
    tanpaSesi();
    gambar();
    expect(await screen.findByRole('button', { name: 'Masuk' })).toBeInTheDocument();
    expect(screen.getByLabelText('Surel')).toBeInTheDocument();
    expect(screen.getByLabelText('Kata sandi')).toHaveAttribute('type', 'password');
  });

  it('mencoba memperbarui sesi sebelum meminta masuk kembali (SRS-S02)', async () => {
    const profil = {
      id: 'p-1',
      email: 'amf@halotec.co.id',
      nama: 'Asisten Manajer Finance',
      peran: ['amf'],
      cakupan: 'all',
      super: false,
    };
    // Cookie akses sudah habis: `/me` menjawab 401 sampai sesi diperbarui.
    let diperbarui = false;
    const perbarui = vi.fn(() => {
      diperbarui = true;
      return new Response(JSON.stringify(profil), { status: 200 });
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (masukan) => {
      const url = String(masukan);
      if (url.endsWith('/auth/refresh')) return perbarui();
      if (url.endsWith('/me') && diperbarui) {
        return new Response(JSON.stringify(profil), { status: 200 });
      }
      return new Response(JSON.stringify({ kode: 'ERR-01', pesan: 'Belum masuk.' }), {
        status: 401,
      });
    });
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
      status: 'ok',
      layanan: 'hibudget-api',
      versi: '0.1.0',
      basisData: 'ok',
      waktu: new Date().toISOString(),
    });

    gambar();

    expect(await screen.findByRole('navigation', { name: 'Menu utama' })).toBeInTheDocument();
    expect(perbarui).toHaveBeenCalled();
  });
});

describe('HalamanMasuk', () => {
  it('memakai tata letak akses: judul panel merek dan logo ber-alt (US-74)', async () => {
    tanpaSesi();
    gambar();
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      /Rencanakan,\s*Pantau,\s*Kendalikan\./,
    );
    expect(screen.getByAltText('HALOTEC Indonesia')).toBeInTheDocument();
    expect(screen.getByText('Gunakan surel kantor Anda.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('nama@halotec-indonesia.com')).toBeInTheDocument();
  });

  it('membuat isian kata sandi selebar kotaknya (US-73)', async () => {
    tanpaSesi();
    gambar();
    const isian = await screen.findByLabelText('Kata sandi');
    expect(isian).toHaveClass('w-full');
    expect(isian.parentElement).toHaveClass('w-full');
  });

  it('menampilkan dan menyembunyikan kata sandi tanpa mengubah nilainya (US-69)', async () => {
    tanpaSesi();
    gambar();
    const isian = await screen.findByLabelText('Kata sandi');
    await userEvent.type(isian, 'rahasia123');
    const tombol = screen.getByRole('button', { name: 'Tampilkan kata sandi' });
    expect(tombol).toHaveAttribute('type', 'button');
    await userEvent.click(tombol);
    expect(isian).toHaveAttribute('type', 'text');
    expect(isian).toHaveValue('rahasia123');
    await userEvent.click(screen.getByRole('button', { name: 'Sembunyikan kata sandi' }));
    expect(isian).toHaveAttribute('type', 'password');
  });

  it('mengirim surel dan kata sandi ke API', async () => {
    tanpaSesi();
    const masuk = vi.spyOn(api, 'masuk').mockResolvedValue({
      id: 'p-1',
      email: 'amf@halotec.co.id',
      nama: 'Asisten Manajer Finance',
      peran: ['amf'],
      cakupan: 'all',
      super: false,
    });
    vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
    vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
      status: 'ok',
      layanan: 'hibudget-api',
      versi: '0.1.0',
      basisData: 'ok',
      waktu: new Date().toISOString(),
    });

    gambar();
    await userEvent.type(await screen.findByLabelText('Surel'), 'amf@halotec.co.id');
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'KataSandiUjiCoba2026');
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(masuk).toHaveBeenCalledWith('amf@halotec.co.id', 'KataSandiUjiCoba2026');
    expect(await screen.findByRole('navigation', { name: 'Menu utama' })).toBeInTheDocument();
  });

  it('menampilkan pesan galat dari API tanpa membocorkan sebabnya', async () => {
    tanpaSesi();
    vi.spyOn(api, 'masuk').mockRejectedValue(
      new GalatApi(401, 'ERR-01', 'Surel atau kata sandi salah.'),
    );

    gambar();
    await userEvent.type(await screen.findByLabelText('Surel'), 'amf@halotec.co.id');
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'SalahSekaliIni2026');
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('note')).toHaveTextContent('Surel atau kata sandi salah.');
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeEnabled();
  });

  it('menampilkan pesan akun terkunci apa adanya (SRS-S04)', async () => {
    tanpaSesi();
    vi.spyOn(api, 'masuk').mockRejectedValue(
      new GalatApi(
        401,
        'ERR-01',
        'Akun terkunci sampai 21.30.00 setelah beberapa percobaan gagal.',
      ),
    );

    gambar();
    await userEvent.type(await screen.findByLabelText('Surel'), 'amf@halotec.co.id');
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'SalahSekaliIni2026');
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('note')).toHaveTextContent('Akun terkunci');
  });

  it('memberi pesan ramah saat server tidak terjangkau', async () => {
    tanpaSesi();
    vi.spyOn(api, 'masuk').mockRejectedValue(new TypeError('Failed to fetch'));

    gambar();
    await userEvent.type(await screen.findByLabelText('Surel'), 'amf@halotec.co.id');
    await userEvent.type(screen.getByLabelText('Kata sandi'), 'KataSandiUjiCoba2026');
    await userEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('note')).toHaveTextContent('Tidak dapat menghubungi server');
  });
});

describe('Lupa kata sandi (US-08)', () => {
  it('meminta tautan setel ulang dan menampilkan jawaban yang netral', async () => {
    tanpaSesi();
    const lupa = vi.spyOn(api, 'lupaKataSandi').mockResolvedValue({
      pesan: 'Bila surel itu terdaftar, tautan setel ulang sudah dikirim ke kotak masuknya.',
    });

    gambar();
    await userEvent.click(await screen.findByRole('button', { name: 'Lupa kata sandi?' }));
    await userEvent.type(screen.getByLabelText('Surel'), 'amf@halotec.co.id');
    await userEvent.click(screen.getByRole('button', { name: 'Kirim tautan' }));

    expect(lupa).toHaveBeenCalledWith('amf@halotec.co.id');
    expect(await screen.findByRole('note')).toHaveTextContent('Bila surel itu terdaftar');
    expect(screen.queryByRole('button', { name: 'Kirim tautan' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Periksa surel Anda' })).toBeInTheDocument();
  });

  it('dapat kembali ke layar masuk', async () => {
    tanpaSesi();
    gambar();
    await userEvent.click(await screen.findByRole('button', { name: 'Lupa kata sandi?' }));
    await userEvent.click(screen.getByRole('button', { name: 'Kembali ke layar masuk' }));
    expect(await screen.findByRole('button', { name: 'Masuk' })).toBeInTheDocument();
  });
});
