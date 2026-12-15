/** Uji layar Daftar Akun (US-14, FR-02, FR-05a). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import type { DaftarAkun, ProfilSaya, RingkasanAkun } from '../api';

function profil(sisa: Partial<ProfilSaya>): ProfilSaya {
  return {
    id: 'p',
    email: 'x@h.id',
    nama: 'Uji',
    peran: ['admin'],
    cakupan: 'all',
    super: false,
    ...sisa,
  };
}

function akun(sisa: Partial<RingkasanAkun>): RingkasanAkun {
  return {
    id: 'a-1',
    code: '6-60101',
    name: 'Listrik Kantor Medan',
    type: 'opex',
    kelompok: { code: '6-60000', name: 'Beban Kantor' },
    location: 'medan',
    isActive: true,
    belumDianggarkan: false,
    ...sisa,
  };
}

const DAFTAR: DaftarAkun = {
  sinkronTerakhir: '2026-12-12T06:00:00.000Z',
  akun: [
    akun({
      id: 'a-0',
      code: '4-40100',
      name: 'Pendapatan Jasa',
      type: 'revenue',
      kelompok: null,
      location: 'bersama',
      belumDianggarkan: true,
    }),
    akun({}),
    akun({ id: 'a-2', code: '6-60102', name: 'Listrik Kantor Jakarta', location: 'jakarta' }),
  ],
};

async function gambar(p: ProfilSaya) {
  window.location.hash = '#/akun';
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(p);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({ jumlahMenungguSaya: 0, dokumen: [] });
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'x',
    versi: '0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilTahunAnggaran').mockResolvedValue({ aktif: 2027, daftar: [] });
  vi.spyOn(api, 'ambilAkun').mockResolvedValue(DAFTAR);
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <App />
    </QueryClientProvider>,
  );
  return screen.findByText('Listrik Kantor Jakarta');
}

beforeEach(() => vi.restoreAllMocks());
afterEach(() => {
  window.location.hash = '';
});

describe('layar Daftar Akun (COA)', () => {
  it('menampilkan kolom mockup, penanda belum dianggarkan, dan baris CAPEX', async () => {
    await gambar(profil({ peran: ['gaf'] }));
    const baris = screen.getByText('Listrik Kantor Medan').closest('tr')!;
    expect(within(baris).getByText('Beban Kantor')).toBeInTheDocument();
    expect(within(baris).getByText('Medan')).toBeInTheDocument();
    expect(within(baris).getByText('Beban Operasional')).toBeInTheDocument();
    expect(screen.getByText('Belum dianggarkan')).toBeInTheDocument();
    expect(
      screen.getByText('Kelompok tambahan di HiBudget (bukan akun Jurnal)'),
    ).toBeInTheDocument();
    // GAF Manajer tidak mengubah lokasi.
    expect(screen.queryByRole('combobox', { name: /Lokasi/ })).not.toBeInTheDocument();
  });

  it('mencari menurut kode atau nama', async () => {
    await gambar(profil({ peran: ['gaf'] }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Cari akun' }), 'jakarta');
    expect(screen.queryByText('Listrik Kantor Medan')).not.toBeInTheDocument();
    expect(screen.getByText('Listrik Kantor Jakarta')).toBeInTheDocument();
  });

  it('Admin mengubah lokasi akun', async () => {
    await gambar(profil({}));
    const ubah = vi.spyOn(api, 'ubahLokasiAkun').mockResolvedValue(akun({ location: 'jakarta' }));
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Lokasi 6-60101' }),
      'jakarta',
    );
    expect(ubah).toHaveBeenCalledWith('a-1', 'jakarta');
  });

  it('pilihan lokasi hanya untuk akun di dalam cakupan pengguna (SRS-S05)', async () => {
    await gambar(profil({ peran: ['amf'], cakupan: 'medan' }));
    expect(screen.getByRole('combobox', { name: 'Lokasi 6-60101' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Lokasi 6-60102' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Lokasi 4-40100' })).not.toBeInTheDocument();
  });
});

describe('impor Daftar Akun dari Jurnal', () => {
  const HASIL: api.HasilImporCoa = {
    diterapkan: false,
    jumlahAkun: 197,
    jumlahKelompok: 30,
    kelompokBaru: 30,
    akunBaru: [
      {
        kode: '5-40000',
        nama: 'Income Tax (PPh 22/23)',
        jenis: 'cogs',
        kelompok: false,
        lokasi: 'bersama',
      },
    ],
    akunBerubah: [
      {
        kode: '6-60101',
        namaLama: 'Listrik',
        namaBaru: 'Listrik Kantor Medan',
        perubahan: ['nama'],
      },
    ],
    akunTetap: 195,
    tidakDiBerkas: [{ kode: '6-99999', nama: 'Akun Lama' }],
    galat: [],
  };

  it('tombol impor hanya untuk pemegang hak sinkronisasi', async () => {
    await gambar(profil({ peran: ['ama'] }));
    expect(screen.queryByRole('button', { name: 'Impor COA dari Jurnal' })).not.toBeInTheDocument();
  });

  it('memeriksa berkas, menampilkan pratinjau, lalu menerapkan', async () => {
    await gambar(profil({ peran: ['amf'] }));
    const impor = vi
      .spyOn(api, 'imporCoa')
      .mockResolvedValueOnce(HASIL)
      .mockResolvedValueOnce({ ...HASIL, diterapkan: true });
    await userEvent.click(screen.getByRole('button', { name: 'Impor COA dari Jurnal' }));
    const berkas = new File(['isi'], 'coa.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await userEvent.upload(screen.getByLabelText('Berkas Daftar Akun (.xlsx)'), berkas);
    const pratinjau = await screen.findByRole('region', { name: 'Pratinjau impor COA' });
    expect(within(pratinjau).getByText('Income Tax (PPh 22/23)')).toBeInTheDocument();
    expect(within(pratinjau).getByText('Listrik → Listrik Kantor Medan')).toBeInTheDocument();
    expect(within(pratinjau).getByText(/6-99999 Akun Lama/)).toBeInTheDocument();
    expect(impor).toHaveBeenLastCalledWith(expect.any(String), false);

    await userEvent.click(screen.getByRole('button', { name: 'Terapkan impor' }));
    expect(impor).toHaveBeenLastCalledWith(expect.any(String), true);
    expect(await screen.findByText(/COA diimpor — 1 akun baru, 1 diperbarui/)).toBeInTheDocument();
  });
});
