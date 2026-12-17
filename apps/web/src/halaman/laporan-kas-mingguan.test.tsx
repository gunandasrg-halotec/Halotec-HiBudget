/** Uji layar Laporan Kas Mingguan (US-59, FR-56). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { LaporanKasMingguan, SelLaporanKas } from '../api';
import { gambarLayar, profil } from './uji-bantu';

afterEach(() => vi.restoreAllMocks());

const JT = 1_000_000;
const s = (p: number, r: number | null, warna: SelLaporanKas['warna'] = null): SelLaporanKas => ({
  proyeksi: String(p * JT),
  realisasi: r === null ? null : String(r * JT),
  selisih: r === null ? null : String((r - p) * JT),
  warna,
});

function laporan(sisa: Partial<LaporanKasMingguan> = {}): LaporanKasMingguan {
  return {
    year: 2027,
    month: 1,
    statusDokumen: 'disetujui',
    gerbang: { terbuka: true, sebab: null },
    adaRealisasi: true,
    catatan: [],
    baris: [
      {
        jenis: 'saldo_awal',
        arah: 'saldo',
        label: 'A. SALDO AWAL',
        sumber: null,
        keterangan: null,
        akun: null,
        diLuarAnggaran: false,
        minggu: [s(100, 100), s(110, null), s(110, null), s(130, null)],
        bulan: s(100, 100),
      },
      {
        jenis: 'bagian',
        arah: 'penerimaan',
        label: 'B. PENERIMAAN',
        sumber: null,
        keterangan: null,
        akun: null,
        diLuarAnggaran: false,
        minggu: [],
        bulan: null,
      },
      {
        jenis: 'baris',
        arah: 'penerimaan',
        label: 'Invoice A',
        sumber: 'jurnal',
        keterangan: 'Invoice terbuka (Jurnal)',
        akun: null,
        diLuarAnggaran: false,
        minggu: [s(10, null), s(0, null), s(20, null), s(0, null)],
        bulan: s(30, null),
      },
      {
        jenis: 'total',
        arah: 'penerimaan',
        label: 'TOTAL PENERIMAAN',
        sumber: null,
        keterangan: null,
        akun: null,
        diLuarAnggaran: false,
        minggu: [s(10, 10), s(0, 0), s(20, 15, 'merah'), s(0, 0)],
        bulan: s(30, 25, 'merah'),
      },
      {
        jenis: 'total',
        arah: 'pengeluaran',
        label: 'TOTAL PENGELUARAN',
        sumber: null,
        keterangan: null,
        akun: null,
        diLuarAnggaran: false,
        minggu: [s(0, null), s(0, null), s(0, null), s(18, null)],
        bulan: s(18, 30, 'merah'),
      },
      {
        jenis: 'saldo_akhir',
        arah: 'saldo',
        label: 'E. SALDO AKHIR',
        sumber: null,
        keterangan: null,
        akun: null,
        diLuarAnggaran: false,
        minggu: [s(110, null), s(110, null), s(130, null), s(112, 95, 'merah')],
        bulan: s(112, 95, 'merah'),
      },
    ],
    ringkasan: [{ label: 'Penerimaan', arah: 'penerimaan', ...s(30, 25, 'merah') }],
    grafik: {
      proyeksi: ['110000000', '110000000', '130000000', '112000000'],
      realisasi: [null, null, null, '95000000'],
    },
    pengeluaranDiLuarAnggaran: '0.00',
    ...sisa,
  };
}

describe('Laporan Kas Mingguan (US-59)', () => {
  it('menampilkan baris, selisih berwarna menurut arah, ringkasan, dan grafik', async () => {
    const spy = vi.spyOn(api, 'ambilLaporanKasMingguan').mockResolvedValue(laporan());
    gambarLayar('lapkas', profil({ peran: ['ama'] }));
    expect(await screen.findByText('TOTAL PENERIMAAN')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledWith(2027, 1);
    expect(screen.getByText('Invoice A')).toBeInTheDocument();
    expect(screen.getByText('JURNAL')).toBeInTheDocument();
    const baris = screen.getByText('TOTAL PENERIMAAN').closest('tr')!;
    expect(
      within(baris).getByText('-5.000.000', { selector: 'td.text-bahaya' }),
    ).toBeInTheDocument();
    // realisasi tak tersedia tampil "—"
    expect(
      within(screen.getByText('Invoice A').closest('tr')!).getAllByText('—').length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: 'Grafik saldo akhir mingguan' })).toBeInTheDocument();
    expect(screen.getByText('Ringkasan Januari 2027')).toBeInTheDocument();
  });

  it('Ekspor PDF/Excel mengunduh bulan yang dipilih (US-60)', async () => {
    vi.spyOn(api, 'ambilLaporanKasMingguan').mockResolvedValue(laporan());
    const ambil = vi
      .spyOn(api, 'ambilBerkasLaporan')
      .mockResolvedValue({ blob: new Blob(['x']), nama: 'laporan.pdf' });
    URL.createObjectURL = vi.fn(() => 'blob:uji');
    URL.revokeObjectURL = vi.fn();
    gambarLayar('lapkas', profil({ peran: ['ama'] }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ekspor Excel' }));
    expect(ambil).toHaveBeenCalledWith('cash-weekly', 'year=2027&month=1', 'xlsx');
    await userEvent.click(screen.getByRole('button', { name: '⛶ Mode presentasi' }));
    expect(screen.queryByRole('button', { name: 'Ekspor Excel' })).toBeNull();
  });

  it('pindah bulan memuat ulang; gerbang tertutup menampilkan sebabnya', async () => {
    const spy = vi.spyOn(api, 'ambilLaporanKasMingguan').mockImplementation(async (_y, m) =>
      m === 2
        ? laporan({
            month: 2,
            statusDokumen: 'draf',
            adaRealisasi: false,
            gerbang: {
              terbuka: false,
              sebab:
                'Anggaran kas Februari 2027 masih Draf; realisasi kas ditarik setelah Disetujui (BR-22).',
            },
          })
        : laporan(),
    );
    gambarLayar('lapkas', profil({ peran: ['gaf'] }));
    await screen.findByText('TOTAL PENERIMAAN');
    await userEvent.click(screen.getByRole('tab', { name: 'Feb' }));
    expect(await screen.findByText(/masih Draf; realisasi kas ditarik/)).toBeInTheDocument();
    expect(spy).toHaveBeenLastCalledWith(2027, 2);
  });

  it('bulan tanpa dokumen menjelaskan belum ada proyeksi', async () => {
    vi.spyOn(api, 'ambilLaporanKasMingguan').mockResolvedValue(
      laporan({ statusDokumen: null, baris: [], adaRealisasi: false }),
    );
    gambarLayar('lapkas', profil({ peran: ['ama'] }));
    expect(await screen.findByText(/belum dibuat; belum ada proyeksi/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '⛶ Mode presentasi' })).not.toBeInTheDocument();
  });

  it('mode presentasi menampilkan tabel penuh dan Esc keluar', async () => {
    vi.spyOn(api, 'ambilLaporanKasMingguan').mockResolvedValue(laporan());
    gambarLayar('lapkas', profil({ peran: ['dir'] }));
    await userEvent.click(await screen.findByRole('button', { name: '⛶ Mode presentasi' }));
    const layar = screen.getByRole('region', { name: 'Mode presentasi' });
    expect(within(layar).getByText('Laporan Kas Mingguan Januari 2027')).toBeInTheDocument();
    expect(within(layar).getByText('TOTAL PENERIMAAN')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Mode presentasi' })).not.toBeInTheDocument();
  });
});
