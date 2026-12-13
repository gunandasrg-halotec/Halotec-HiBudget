/** Uji layar Log Audit (US-12, FR-45, NFR-03). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import { waktuLog } from './HalamanAudit';
import * as api from '../api';
import type { BarisLog, HalamanLog, ProfilSaya } from '../api';

const ADMIN: ProfilSaya = {
  id: 'p-admin',
  email: 'admin@halotec.co.id',
  nama: 'Admin Sistem',
  peran: ['admin'],
  cakupan: 'all',
  super: false,
};

function baris(sisa: Partial<BarisLog> = {}): BarisLog {
  return {
    id: 'log-1',
    waktu: '2026-12-12T08:30:00.000Z',
    pelaku: { id: 'p-admin', nama: 'Admin Sistem', peran: 'Admin' },
    aksi: 'pengguna.ditambahkan',
    entitas: 'user',
    entitasId: 'p-2',
    ringkasan: 'Menambah pengguna Andi Saputra (andi@halotec.co.id).',
    ...sisa,
  };
}

async function gambar(halaman: HalamanLog) {
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(ADMIN);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({ jumlahMenungguSaya: 0, dokumen: [] });
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0.1.0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });

  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={klien}>
      <App />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { name: 'Log Audit' });
  if (halaman.baris.length > 0) await screen.findByText(halaman.baris[0]!.ringkasan);
}

beforeEach(() => {
  window.location.hash = '#/audit';
});

afterEach(() => {
  vi.restoreAllMocks();
  window.location.hash = '';
});

describe('Layar Log Audit', () => {
  it('menampilkan waktu, pelaku, dan kegiatan', async () => {
    const halaman: HalamanLog = { baris: [baris()], berikutnya: null };
    vi.spyOn(api, 'ambilLogAudit').mockResolvedValue(halaman);
    await gambar(halaman);

    const tr = screen.getByText(halaman.baris[0]!.ringkasan).closest('tr')!;
    expect(within(tr).getByText('Admin Sistem')).toBeInTheDocument();
    expect(within(tr).getByText('Admin')).toBeInTheDocument();
    expect(within(tr).getByText('pengguna.ditambahkan')).toBeInTheDocument();
  });

  it('menandai peristiwa tanpa pelaku sebagai Sistem', async () => {
    // Mis. percobaan masuk yang gagal: tidak ada sesi, tetapi tetap tercatat (SRS-S04).
    const halaman: HalamanLog = {
      baris: [
        baris({
          id: 'log-2',
          pelaku: null,
          aksi: 'masuk.gagal',
          ringkasan: 'Percobaan masuk gagal untuk surel tak dikenal.',
        }),
      ],
      berikutnya: null,
    };
    vi.spyOn(api, 'ambilLogAudit').mockResolvedValue(halaman);
    await gambar(halaman);

    const tr = screen.getByText(halaman.baris[0]!.ringkasan).closest('tr')!;
    expect(within(tr).getByText('Sistem')).toBeInTheDocument();
  });

  it('tidak menawarkan tindakan apa pun — log audit hanya dibaca', async () => {
    const halaman: HalamanLog = { baris: [baris()], berikutnya: null };
    vi.spyOn(api, 'ambilLogAudit').mockResolvedValue(halaman);
    await gambar(halaman);

    // Hanya tombol kepala halaman: lonceng notifikasi (US-62) dan Keluar.
    expect(screen.queryAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Notifikasi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keluar' })).toBeInTheDocument();
  });

  it('memuat halaman berikutnya dengan kursor', async () => {
    const pertama: HalamanLog = { baris: [baris()], berikutnya: 'log-1' };
    const kedua: HalamanLog = {
      baris: [baris({ id: 'log-9', ringkasan: 'Mengubah cakupan Rina Sari.' })],
      berikutnya: null,
    };
    const ambil = vi
      .spyOn(api, 'ambilLogAudit')
      .mockResolvedValueOnce(pertama)
      .mockResolvedValueOnce(kedua);

    await gambar(pertama);

    await userEvent.click(screen.getByRole('button', { name: 'Muat lebih banyak' }));

    expect(await screen.findByText('Mengubah cakupan Rina Sari.')).toBeInTheDocument();
    expect(ambil).toHaveBeenLastCalledWith({ cursor: 'log-1' });
    // Baris halaman pertama tetap tampil.
    expect(screen.getByText(pertama.baris[0]!.ringkasan)).toBeInTheDocument();
  });

  it('menyembunyikan tombol muat lebih banyak bila log sudah habis', async () => {
    const halaman: HalamanLog = { baris: [baris()], berikutnya: null };
    vi.spyOn(api, 'ambilLogAudit').mockResolvedValue(halaman);
    await gambar(halaman);

    expect(screen.queryByRole('button', { name: 'Muat lebih banyak' })).not.toBeInTheDocument();
  });

  it('menampilkan pesan kosong bila belum ada catatan', async () => {
    vi.spyOn(api, 'ambilLogAudit').mockResolvedValue({ baris: [], berikutnya: null });
    await gambar({ baris: [], berikutnya: null });

    expect(await screen.findByText('Belum ada catatan.')).toBeInTheDocument();
  });
});

describe('waktuLog', () => {
  it('menampilkan waktu setempat yang terbaca', () => {
    expect(waktuLog('2026-12-12T08:30:00.000Z')).toMatch(/2026/);
  });

  it('memakai bentuk `YYYY-MM-DD HH:mm` seperti mockup v1.0', () => {
    expect(waktuLog('2026-12-12T08:30:00.000Z')).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  it('mengembalikan nilai apa adanya bila bukan waktu yang sah', () => {
    expect(waktuLog('bukan-waktu')).toBe('bukan-waktu');
  });
});
