/** Uji layar Pengguna & Peran (US-09, FR-44b, FR-44d, K-30). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import type { DaftarPengguna, ProfilSaya, RingkasanPengguna } from '../api';

const ADMIN: ProfilSaya = {
  id: 'p-admin',
  email: 'admin@halotec.co.id',
  nama: 'Admin Sistem',
  peran: ['admin'],
  cakupan: 'all',
  super: false,
};

function pengguna(sisa: Partial<RingkasanPengguna> = {}): RingkasanPengguna {
  return {
    id: 'p-1',
    nama: 'Rina Sari',
    email: 'rina@halotec.co.id',
    peran: ['staff_mdn'],
    cakupan: 'medan',
    status: 'aktif',
    terakhirMasuk: null,
    undanganMenunggu: false,
    ...sisa,
  };
}

const DAFTAR: DaftarPengguna = {
  pengguna: [
    pengguna(),
    pengguna({
      id: 'p-admin',
      nama: 'Admin Sistem',
      email: 'admin@halotec.co.id',
      peran: ['admin'],
      cakupan: 'all',
    }),
    pengguna({
      id: 'p-2',
      nama: 'Budi Hartono',
      email: 'budi@halotec.co.id',
      peran: ['ama'],
      cakupan: 'all',
      status: 'menunggu_aktivasi',
      undanganMenunggu: true,
    }),
  ],
  peranTanpaPenggunaAktif: ['gaf', 'amf'],
};

async function gambar(profil: ProfilSaya = ADMIN, daftar: DaftarPengguna = DAFTAR) {
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(profil);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({ jumlahMenungguSaya: 0, dokumen: [] });
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0.1.0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilDaftarPengguna').mockResolvedValue(daftar);

  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={klien}>
      <App />
    </QueryClientProvider>,
  );

  await screen.findByRole('heading', { name: 'Pengguna & Peran' });
  // Tabel baru terisi setelah `GET /users` dijawab.
  await screen.findByText('Hak tiap peran');
  if (daftar.pengguna.length > 0) await screen.findByText(daftar.pengguna[0]!.email);
}

/** Baris tabel milik satu pengguna, dicari lewat surelnya. */
function baris(surel: string): HTMLElement {
  const sel = screen.getByText(surel);
  const tr = sel.closest('tr');
  if (!tr) throw new Error(`Baris untuk ${surel} tidak ditemukan.`);
  return tr;
}

beforeEach(() => {
  window.location.hash = '#/user';
});

afterEach(() => {
  vi.restoreAllMocks();
  window.location.hash = '';
});

describe('Layar Pengguna & Peran', () => {
  it('menampilkan pengguna beserta peran, cakupan, dan statusnya', async () => {
    await gambar();

    expect(within(baris('rina@halotec.co.id')).getByText('Rina Sari')).toBeInTheDocument();
    expect(within(baris('rina@halotec.co.id')).getByLabelText('Peran Rina Sari')).toHaveValue(
      'staff_mdn',
    );
    expect(within(baris('rina@halotec.co.id')).getByLabelText('Cakupan Rina Sari')).toHaveValue(
      'medan',
    );
    expect(within(baris('budi@halotec.co.id')).getByText('Menunggu aktivasi')).toBeInTheDocument();
  });

  it('memperingatkan peran yang tidak dipegang pengguna aktif (FR-44b)', async () => {
    await gambar();
    const peringatan = screen.getByText(/Peran tanpa pengguna aktif/).closest('div');
    expect(peringatan).toHaveTextContent('GAF Manajer');
    expect(peringatan).toHaveTextContent('Asisten Manajer Finance');
  });

  it('tidak memperingatkan bila seluruh peran terisi', async () => {
    await gambar(ADMIN, { ...DAFTAR, peranTanpaPenggunaAktif: [] });
    expect(screen.queryByText(/Peran tanpa pengguna aktif/)).not.toBeInTheDocument();
  });

  it('borang tambah pengguna tidak memiliki isian kata sandi (FR-44d, K-37)', async () => {
    await gambar();
    await userEvent.click(screen.getByRole('button', { name: '+ Tambah pengguna' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Nama lengkap')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Surel')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Peran')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Cakupan')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/kata sandi/i)).not.toBeInTheDocument();
    expect(dialog.querySelector('input[type="password"]')).toBeNull();
  });

  it('menolak surel yang tidak sah sebelum memanggil API', async () => {
    await gambar();
    const tambah = vi.spyOn(api, 'tambahPengguna');

    await userEvent.click(screen.getByRole('button', { name: '+ Tambah pengguna' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama lengkap'), 'Andi Saputra');
    await userEvent.type(within(dialog).getByLabelText('Surel'), 'bukan-surel');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));

    expect(await within(dialog).findByText('Format surel tidak sah.')).toBeInTheDocument();
    expect(tambah).not.toHaveBeenCalled();
  });

  it('mengirim nama, surel, peran, dan cakupan saat menambah pengguna', async () => {
    await gambar();
    const tambah = vi.spyOn(api, 'tambahPengguna').mockResolvedValue({
      pengguna: pengguna({ id: 'p-3', nama: 'Andi Saputra', email: 'andi@halotec.co.id' }),
      undangan: { kedaluwarsa: new Date().toISOString(), tautan: 'http://x/#/aktivasi?token=abc' },
    });

    await userEvent.click(screen.getByRole('button', { name: '+ Tambah pengguna' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nama lengkap'), 'Andi Saputra');
    await userEvent.type(within(dialog).getByLabelText('Surel'), 'andi@halotec.co.id');
    await userEvent.selectOptions(within(dialog).getByLabelText('Peran'), 'staff_jkt');
    await userEvent.selectOptions(within(dialog).getByLabelText('Cakupan'), 'jakarta');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));

    expect(tambah).toHaveBeenCalledWith({
      nama: 'Andi Saputra',
      email: 'andi@halotec.co.id',
      peran: ['staff_jkt'],
      cakupan: 'jakarta',
    });
    expect(await screen.findByText(/tautan undangan dikirim ke/)).toBeInTheDocument();
  });

  it('mengubah peran dan cakupan lewat daftar pilihan (FR-44a, K-30)', async () => {
    await gambar();
    const ubahPeran = vi
      .spyOn(api, 'ubahPeranPengguna')
      .mockResolvedValue(pengguna({ peran: ['ama'] }));
    const ubahCakupan = vi
      .spyOn(api, 'ubahCakupanPengguna')
      .mockResolvedValue(pengguna({ cakupan: 'jakarta' }));

    await userEvent.selectOptions(
      within(baris('rina@halotec.co.id')).getByLabelText('Peran Rina Sari'),
      'ama',
    );
    expect(ubahPeran).toHaveBeenCalledWith('p-1', ['ama']);

    await userEvent.selectOptions(
      within(baris('rina@halotec.co.id')).getByLabelText('Cakupan Rina Sari'),
      'jakarta',
    );
    expect(ubahCakupan).toHaveBeenCalledWith('p-1', 'jakarta');
  });

  it('menonaktifkan pengguna lain, tetapi tidak akun sendiri', async () => {
    await gambar();
    const ubahStatus = vi
      .spyOn(api, 'ubahStatusPengguna')
      .mockResolvedValue(pengguna({ status: 'nonaktif' }));

    await userEvent.click(
      within(baris('rina@halotec.co.id')).getByRole('button', { name: 'Nonaktifkan' }),
    );
    expect(ubahStatus).toHaveBeenCalledWith('p-1', 'nonaktif');

    expect(
      within(baris('admin@halotec.co.id')).getByRole('button', { name: 'Nonaktifkan' }),
    ).toBeDisabled();
  });

  it('menawarkan kirim ulang undangan untuk yang menunggu aktivasi, setel ulang untuk yang aktif', async () => {
    await gambar();
    const undangan = vi
      .spyOn(api, 'kirimUndangan')
      .mockResolvedValue({ kedaluwarsa: new Date().toISOString() });
    const setelUlang = vi
      .spyOn(api, 'kirimSetelUlang')
      .mockResolvedValue({ kedaluwarsa: new Date().toISOString() });

    await userEvent.click(
      within(baris('budi@halotec.co.id')).getByRole('button', { name: 'Kirim ulang undangan' }),
    );
    expect(undangan).toHaveBeenCalledWith('p-2');

    await userEvent.click(
      within(baris('rina@halotec.co.id')).getByRole('button', { name: 'Setel ulang kata sandi' }),
    );
    expect(setelUlang).toHaveBeenCalledWith('p-1');

    // Yang menunggu aktivasi tidak menawarkan setel ulang kata sandi.
    expect(
      within(baris('budi@halotec.co.id')).queryByRole('button', { name: 'Setel ulang kata sandi' }),
    ).not.toBeInTheDocument();
  });

  it('Direktur melihat layar ini sebagai Super User (K-31)', async () => {
    await gambar({ ...ADMIN, id: 'p-dir', peran: ['dir'], super: true });
    expect(screen.getByRole('button', { name: '+ Tambah pengguna' })).toBeInTheDocument();
  });

  it('menampilkan tabel hak tiap peran', async () => {
    await gambar();
    expect(screen.getByText('Hak tiap peran')).toBeInTheDocument();
    expect(screen.getByText('Super User')).toBeInTheDocument();
  });
});
