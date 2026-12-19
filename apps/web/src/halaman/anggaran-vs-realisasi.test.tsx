/** Uji layar Anggaran vs Realisasi (US-57, FR-38, FR-54). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { BarisAvr, LaporanAvr } from '../api';
import { gambarLayar, profil } from './uji-bantu';

const b = (kode: string, nama: string, sisa: Partial<BarisAvr> = {}): BarisAvr => ({
  kode,
  nama,
  anggaran: '1000000000.00',
  realisasi: '400000000.00',
  varians: '600000000.00',
  serapan: 0.4,
  warna: 'merah',
  peringatan: true,
  ...sisa,
});

function laporan(sisa: Partial<LaporanAvr> = {}): LaporanAvr {
  return {
    tahun: 2027,
    dari: 1,
    sampai: 12,
    dokumen: { id: 'd', version: 1, status: 'berlaku' },
    bulanTerealisasi: [1, 2],
    status: 'sebagian',
    sebab: 'Realisasi baru tersedia sampai Februari.',
    memoPpn: { pajak: '11000000.00', totalInvoice: '111000000.00' },
    serapanPenjualan: {
      target: '4000000000.00',
      realisasiYtd: '400000000.00',
      rasio: 0.1,
      warna: 'merah',
      peringatan: true,
    },
    pendapatan: {
      akun: [
        b('4-10000', 'Autogate System Sales', { serapan: null, warna: null, peringatan: false }),
      ],
      total: b('', 'TOTAL PENDAPATAN', { serapan: null, warna: null, peringatan: false }),
    },
    hpp: {
      kelompok: [{ ...b('PURCH', 'Purchasing'), akun: [b('5-10100', 'Pembelian Barang')] }],
      total: b('', 'TOTAL HPP'),
    },
    opex: { kelompok: [], total: b('', 'TOTAL BEBAN OPERASIONAL') },
    labaOperasional: b('', 'LABA (RUGI) OPERASIONAL', {
      varians: '-5000000.00',
      serapan: 0.95,
      warna: 'hijau',
      peringatan: false,
    }),
    ...sisa,
  };
}

afterEach(() => vi.restoreAllMocks());

async function buka(data = laporan()) {
  const spy = vi.spyOn(api, 'ambilAnggaranVsRealisasi').mockResolvedValue(data);
  gambarLayar('avr', profil({ peran: ['gaf'] }));
  await screen.findByText('Autogate System Sales');
  return spy;
}

describe('Anggaran vs Realisasi', () => {
  it('menampilkan tabel, serapan berwarna, peringatan serapan rendah, dan sebab sebagian', async () => {
    await buka();
    expect(screen.getByRole('heading', { name: 'Anggaran vs Realisasi' })).toBeInTheDocument();
    expect(screen.getByText('Realisasi baru tersedia sampai Februari.')).toBeInTheDocument();
    expect(screen.getByText('10%').dataset.warna).toBe('merah');
    expect(screen.getAllByText('serapan rendah').length).toBeGreaterThan(0);
    expect(screen.getByText('LABA (RUGI) OPERASIONAL')).toBeInTheDocument();
    expect(screen.getByText('Memo: PPN atas penjualan')).toBeInTheDocument();
    expect(screen.getByText('11.000.000')).toBeInTheDocument();
    expect(screen.getByText('111.000.000')).toBeInTheDocument();
    expect(screen.getByText('PENJUALAN (basis akrual / invoice, tanpa PPN)')).toBeInTheDocument();
  });

  it('kelompok dapat dibuka untuk melihat akun', async () => {
    await buka();
    expect(screen.queryByText('Pembelian Barang')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Purchasing/ }));
    expect(screen.getByText('Pembelian Barang')).toBeInTheDocument();
  });

  it('realisasi ditutup gerbang tampil "—" beserta sebab', async () => {
    const kosong = (x: BarisAvr): BarisAvr => ({
      ...x,
      realisasi: null,
      varians: null,
      serapan: null,
      warna: null,
      peringatan: false,
    });
    await buka(
      laporan({
        status: 'kosong',
        sebab: 'Anggaran tahunan 2027 masih Penyusunan; realisasi ditarik setelah Berlaku (BR-25).',
        pendapatan: {
          akun: [kosong(b('4-10000', 'Autogate System Sales'))],
          total: kosong(b('', 'TOTAL PENDAPATAN')),
        },
      }),
    );
    expect(screen.getByText(/BR-25/)).toBeInTheDocument();
    const baris = screen.getByText('Autogate System Sales').closest('tr')!;
    expect(within(baris).getAllByText('—').length).toBeGreaterThanOrEqual(3);
  });

  it('mengganti periode memanggil API dengan rentang baru; bulan awal menyeret bulan akhir', async () => {
    const spy = await buka();
    await userEvent.selectOptions(screen.getByLabelText('Bulan awal'), '3');
    await userEvent.selectOptions(screen.getByLabelText('Bulan akhir'), '3');
    expect(spy).toHaveBeenLastCalledWith(2027, 3, 3);
    await userEvent.selectOptions(screen.getByLabelText('Bulan akhir'), '2');
    expect((screen.getByLabelText('Bulan awal') as HTMLSelectElement).value).toBe('2');
  });

  it('Ekspor PDF/Excel memakai periode terpilih dan hilang di mode presentasi (US-60)', async () => {
    await buka();
    const ambil = vi
      .spyOn(api, 'ambilBerkasLaporan')
      .mockResolvedValue({ blob: new Blob(['x']), nama: 'laporan.pdf' });
    URL.createObjectURL = vi.fn(() => 'blob:uji');
    URL.revokeObjectURL = vi.fn();
    await userEvent.click(screen.getByRole('button', { name: 'Ekspor PDF' }));
    expect(ambil).toHaveBeenCalledWith('budget-vs-actual', 'year=2027&from=1&to=12', 'pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Ekspor Excel' }));
    expect(ambil).toHaveBeenLastCalledWith('budget-vs-actual', 'year=2027&from=1&to=12', 'xlsx');
    await userEvent.click(screen.getByRole('button', { name: '⛶ Mode presentasi' }));
    expect(screen.queryByRole('button', { name: 'Ekspor PDF' })).toBeNull();
  });

  it('mode presentasi memuat pemilih periode dan keluar dengan Esc', async () => {
    await buka();
    await userEvent.click(screen.getByRole('button', { name: '⛶ Mode presentasi' }));
    const layar = screen.getByRole('region', { name: 'Mode presentasi' });
    expect(within(layar).getByText('Anggaran vs Realisasi 2027')).toBeInTheDocument();
    expect(within(layar).getByLabelText('Bulan awal')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Mode presentasi' })).not.toBeInTheDocument();
  });
});
