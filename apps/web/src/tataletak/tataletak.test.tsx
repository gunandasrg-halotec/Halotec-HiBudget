/** Uji kerangka tata letak US-05 dan sesi US-06: menu mengikuti hak akses. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { inisial } from './sesi';
import { App } from '../App';
import { MENU, cariMenu, menuAwal, menuUntuk } from './navigasi';
import * as api from '../api';
import type { ProfilSaya } from '../api';

function profil(sisa: Partial<ProfilSaya> = {}): ProfilSaya {
  return {
    id: 'p-1',
    email: 'amf@halotec.co.id',
    nama: 'Asisten Manajer Finance',
    peran: ['amf'],
    cakupan: 'all',
    super: false,
    ...sisa,
  };
}

async function gambar(pengguna: ProfilSaya) {
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(pengguna);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({ jumlahMenungguSaya: 0, dokumen: [] });
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0.1.0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilTahunAnggaran').mockResolvedValue({
    aktif: 2027,
    daftar: [
      {
        id: 't-2027',
        year: 2027,
        status: 'penyusunan',
        openingCash: '0.00',
        aktif: true,
        versiBerlaku: null,
      },
    ],
  });

  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const hasil = render(
    <QueryClientProvider client={klien}>
      <App />
    </QueryClientProvider>,
  );

  // Menunggu sesi termuat.
  await screen.findByRole('navigation', { name: 'Menu utama' });
  return hasil;
}

beforeEach(() => {
  window.location.hash = '';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('navigasi', () => {
  it('Direktur melihat seluruh menu (Super User, K-31)', () => {
    expect(menuUntuk(['dir'], true)).toHaveLength(MENU.length);
  });

  it('Staff Finance Medan hanya melihat dasbor dan penganggaran', () => {
    expect(menuUntuk(['staff_mdn']).map((m) => m.kunci)).toEqual(['dasbor', 'tahunan', 'kas']);
  });

  it('Admin tidak melihat layar penganggaran maupun persetujuan', () => {
    const kunci = menuUntuk(['admin']).map((m) => m.kunci);
    expect(kunci).not.toContain('tahunan');
    expect(kunci).not.toContain('setuju');
    expect(kunci).toEqual(['dasbor', 'akun', 'tahun', 'sync', 'user', 'audit']);
  });

  it('menggabungkan menu bila pengguna memegang dua peran (ENT-03)', () => {
    const kunci = menuUntuk(['admin', 'amf']).map((m) => m.kunci);
    expect(kunci).toContain('user');
    expect(kunci).toContain('tahunan');
  });

  it('menu awal adalah menu pertama yang boleh dilihat', () => {
    expect(menuAwal(['admin']).kunci).toBe('dasbor');
  });

  it('setiap menu menyebut cerita pembangunnya dan kuncinya tidak kembar', () => {
    expect(MENU.every((m) => /^US-\d+$/.test(m.cerita))).toBe(true);
    expect(new Set(MENU.map((m) => m.kunci)).size).toBe(MENU.length);
  });

  it('cariMenu mengembalikan undefined untuk jalur asing', () => {
    expect(cariMenu('tidak-ada')).toBeUndefined();
  });
});

describe('inisial', () => {
  it('mengambil dua huruf pertama tanpa keterangan dalam kurung', () => {
    expect(inisial('Asisten Manajer Finance (contoh)')).toBe('AM');
    expect(inisial('Direktur')).toBe('D');
  });
});

describe('TataLetak', () => {
  it('menampilkan menu samping sesuai peran pengguna yang masuk', async () => {
    await gambar(profil({ peran: ['staff_jkt'], cakupan: 'jakarta' }));
    const menu = screen.getByRole('navigation', { name: 'Menu utama' });
    expect(within(menu).getByRole('link', { name: 'Anggaran Kas Mingguan' })).toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Log Audit' })).not.toBeInTheDocument();
  });

  it('membuka Dasbor saat jalur kosong dan menandainya sebagai halaman aktif', async () => {
    await gambar(profil());
    expect(screen.getByRole('link', { name: 'Dasbor' })).toHaveAttribute('aria-current', 'page');
  });

  it('berpindah layar saat menu diklik', async () => {
    await gambar(profil({ peran: ['dir'], super: true }));
    // Layar Pendapatan (US-58) sudah jadi dan diuji di `halaman/pendapatan.test.tsx`; di sini
    // cukup memastikan menu berpindah layar (judul layar memakai nama panjang mockup).
    await userEvent.click(
      screen.getByRole('link', { name: 'Penjualan: Invoice vs Penerimaan Kas' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Penjualan: Invoice vs Penerimaan Kas' }),
    ).toBeInTheDocument();
  });

  it('mengalihkan jalur yang tidak boleh dilihat ke menu pertama pengguna', async () => {
    window.location.hash = '#/audit';
    await gambar(profil({ peran: ['staff_mdn'], cakupan: 'medan' }));
    expect(await screen.findByRole('heading', { name: 'Dasbor' })).toBeInTheDocument();
  });

  it('menampilkan nama, peran, cakupan, dan tahun anggaran', async () => {
    await gambar(profil());
    expect(await screen.findByRole('combobox', { name: 'Tahun anggaran' })).toHaveValue('2027');
    expect(screen.getByText('Asisten Manajer Finance')).toBeInTheDocument();
    expect(screen.getByText(/Semua unit/)).toBeInTheDocument();
    expect(screen.getByText(/^Jurnal:/)).toBeInTheDocument();
  });

  it('kepala halaman memuat lonceng notifikasi tepat sebelum tombol Keluar (US-62)', async () => {
    await gambar(profil());
    const tombol = within(screen.getByRole('banner')).getAllByRole('button');
    const nama = tombol.map((t) => t.getAttribute('aria-label') ?? t.textContent);
    expect(nama.slice(-2)).toEqual(['Notifikasi', 'Keluar']);
  });

  it('tombol Keluar memanggil API keluar', async () => {
    const keluar = vi.spyOn(api, 'keluar').mockResolvedValue({ keluar: true });
    await gambar(profil());
    await userEvent.click(screen.getByRole('button', { name: 'Keluar' }));
    expect(keluar).toHaveBeenCalledOnce();
  });

  it('Super User melihat seluruh menu meski perannya satu', async () => {
    await gambar(profil({ peran: ['dir'], nama: 'Direktur', super: true }));
    const menu = screen.getByRole('navigation', { name: 'Menu utama' });
    expect(within(menu).getAllByRole('link')).toHaveLength(MENU.length);
  });
});
