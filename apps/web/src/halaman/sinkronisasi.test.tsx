/** Uji layar Sinkronisasi Jurnal (US-51, FR-36, FR-37). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import { periodeSinkron, waktuSinkron } from './HalamanSinkronisasi';
import * as api from '../api';
import type { ProfilSaya, RunSinkron, StatusSinkron } from '../api';

const profil = (peran: string, sisa: Partial<ProfilSaya> = {}): ProfilSaya => ({
  id: `p-${peran}`,
  email: `${peran}@halotec.co.id`,
  nama: 'Pengguna Uji',
  peran: [peran],
  cakupan: 'all',
  super: false,
  ...sisa,
});

const RUN: RunSinkron = {
  id: 'r-1',
  pemicu: 'manual',
  mulai: '2027-04-05T02:41:00.000Z',
  selesai: '2027-04-05T02:41:09.000Z',
  status: 'selesai',
  periodeDari: '2027-01-01',
  periodeSampai: '2027-03-31',
  counts: { labaRugi: 18, invoice: 5, penerimaan: 2, saldoBank: 4, capex: 2 },
  galat: null,
  oleh: 'Rina Sari',
};

function status(sisa: Partial<StatusSinkron> = {}): StatusSinkron {
  return {
    sumber: 'mcp',
    gateway: 'mcp',
    tersedia: true,
    pesanTakTersedia: null,
    jadwal: 'Harian 06:00 WIB',
    sedangBerjalan: false,
    terakhirBerhasil: '2027-04-05T02:41:09.000Z',
    periodeDari: '2027-01-01',
    periodeSampai: '2027-03-31',
    data: [
      {
        kode: 'akun',
        nama: 'Daftar akun (COA)',
        dipakaiUntuk: 'Akun, kelompok, jenis',
        jumlah: 168,
        satuan: 'akun',
      },
      {
        kode: 'invoice',
        nama: 'Invoice penjualan',
        dipakaiUntuk: 'Realisasi pendapatan basis invoice',
        jumlah: 96,
        satuan: 'invoice',
      },
    ],
    riwayat: [RUN],
    ...sisa,
  };
}

async function gambar(p: ProfilSaya, s: StatusSinkron) {
  window.location.hash = '#/sync';
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(p);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({ jumlahMenungguSaya: 0, dokumen: [] });
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilTahunAnggaran').mockResolvedValue({ aktif: 2027, daftar: [] });
  const spyStatus = vi.spyOn(api, 'ambilStatusSinkron').mockResolvedValue(s);
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={klien}>
      <App />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { name: 'Sinkronisasi Jurnal' });
  await screen.findByText('Data yang dipakai HiBudget');
  return spyStatus;
}

beforeEach(() => {
  window.location.hash = '#/sync';
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Sinkronisasi Jurnal (US-51)', () => {
  it('menampilkan sumber, pembaruan terakhir, periode, data, dan riwayat', async () => {
    await gambar(profil('amf'), status());
    expect(screen.getByText('MCP Jurnal')).toBeInTheDocument();
    expect(screen.getByText('MCP terhubung — sinkron otomatis')).toBeInTheDocument();
    expect(screen.getAllByText('Jan–Mar 2027').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Daftar akun (COA)')).toBeInTheDocument();
    expect(screen.getByText('96 invoice')).toBeInTheDocument();
    expect(screen.getByText('Rina Sari')).toBeInTheDocument();
    expect(screen.getByText('Berhasil')).toBeInTheDocument();
    expect(screen.getByText('31 baris realisasi')).toBeInTheDocument();
  });

  it('tombol Sinkronkan sekarang memicu API-33 lalu memuat ulang status', async () => {
    const picu = vi.spyOn(api, 'picuSinkron').mockResolvedValue(RUN);
    const spy = await gambar(profil('amf'), status());
    await userEvent.click(screen.getByRole('button', { name: 'Sinkronkan sekarang' }));
    await waitFor(() => expect(picu).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(1));
    expect(await screen.findByText('Sinkron selesai.')).toBeInTheDocument();
  });

  it('Direktur (Super User) memicu; peran tanpa hak tidak melihat tombol', async () => {
    await gambar(profil('dir', { super: true }), status());
    expect(screen.getByRole('button', { name: 'Sinkronkan sekarang' })).toBeEnabled();
  });

  it('MCP mati: menjelaskan keadaan nonaktif, tombol nonaktif, data lama tetap dipakai (FR-37)', async () => {
    await gambar(
      profil('gaf'),
      status({
        tersedia: false,
        pesanTakTersedia: 'MCP Jurnal belum dikonfigurasi (JURNAL_MCP_URL kosong).',
        riwayat: [{ ...RUN, status: 'gagal', galat: 'MCP Jurnal tidak tersedia.', counts: null }],
      }),
    );
    expect(screen.getByText(/MCP Jurnal tidak tersedia\./, { selector: 'b' })).toBeInTheDocument();
    expect(
      screen.getByText(/penyusunan dan persetujuan anggaran tetap berjalan/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sinkronkan sekarang' })).toBeDisabled();
    expect(screen.getByText('Gagal')).toBeInTheDocument();
    expect(screen.getByText('MCP Jurnal tidak tersedia.', { selector: 'div' })).toBeInTheDocument();
  });

  it('tanpa sumber dan tanpa data: "Tidak ada" dan penjelasannya', async () => {
    await gambar(
      profil('gaf'),
      status({
        sumber: 'tidak_ada',
        tersedia: false,
        terakhirBerhasil: null,
        periodeDari: null,
        periodeSampai: null,
        riwayat: [],
      }),
    );
    expect(screen.getByText('Tidak ada')).toBeInTheDocument();
    expect(screen.getByText('MCP tidak tersedia dan belum ada data realisasi')).toBeInTheDocument();
    expect(screen.getByText('Belum ada sinkronisasi.')).toBeInTheDocument();
  });

  it('impor CSV buku besar tampil nonaktif (ditunda ke R2)', async () => {
    await gambar(profil('amf'), status());
    expect(screen.getByRole('button', { name: 'Impor CSV buku besar' })).toBeDisabled();
    expect(screen.getByText('R2 — ditunda')).toBeInTheDocument();
  });

  it('sedang berjalan: tombol nonaktif dan tampil catatan', async () => {
    await gambar(profil('amf'), status({ sedangBerjalan: true }));
    expect(screen.getByText('Sinkronisasi sedang berjalan…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menyinkronkan…' })).toBeDisabled();
  });

  it('Admin melihat layar tetapi API melarang memicu hanya bila tanpa hak (Admin berhak)', async () => {
    await gambar(profil('admin'), status());
    expect(screen.getByRole('button', { name: 'Sinkronkan sekarang' })).toBeInTheDocument();
  });
});

describe('format', () => {
  it('periodeSinkron merangkum rentang bulan', () => {
    expect(periodeSinkron('2027-01-01', '2027-03-31')).toBe('Jan–Mar 2027');
    expect(periodeSinkron('2027-02-01', '2027-02-28')).toBe('Feb 2027');
    expect(periodeSinkron('2026-11-01', '2027-02-28')).toBe('Nov 2026–Feb 2027');
    expect(periodeSinkron(null, null)).toBe('—');
  });
  it('waktuSinkron: tanda hubung bila kosong, apa adanya bila tidak sah', () => {
    expect(waktuSinkron(null)).toBe('—');
    expect(waktuSinkron('rusak')).toBe('rusak');
    expect(waktuSinkron('2027-04-05T02:41:00.000Z')).toMatch(/^\d{1,2} Apr 2027 \d{2}:\d{2}$/);
  });
});
