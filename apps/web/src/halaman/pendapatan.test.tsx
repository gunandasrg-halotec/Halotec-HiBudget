/** Uji layar Pendapatan: Invoice vs Kas (US-58, FR-55, K-35). */
import { NAMA_KATEGORI } from '@hibudget/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import type { DeretPendapatan, LaporanPendapatan, ProfilSaya } from '../api';

const profil = (peran: string): ProfilSaya => ({
  id: `p-${peran}`,
  email: `${peran}@halotec.co.id`,
  nama: 'Pengguna Uji',
  peran: [peran],
  cakupan: 'all',
  super: false,
});

const juta = (...n: (number | null)[]): (string | null)[] =>
  Array.from({ length: 12 }, (_, i) => (n[i] == null ? null : `${n[i]! * 1_000_000}.00`));
const deret = (...n: (number | null)[]): DeretPendapatan => {
  const b = juta(...n);
  const ada = b.filter((v): v is string => v !== null);
  return { bulan: b, total: ada.length ? `${ada.reduce((s, v) => s + Number(v), 0)}.00` : null };
};
const kosong = (): DeretPendapatan => ({ bulan: Array(12).fill(null), total: null });

function laporan(sisa: Partial<LaporanPendapatan> = {}): LaporanPendapatan {
  const blok = (kode: 'carry_over' | 'contracted' | 'committed' | 'leads') => ({
    kode,
    anggaran: deret(100, 100, 100),
    invoice: kode === 'contracted' ? deret(60, 50) : deret(0, 0),
    pajak: deret(0, 0),
    tanpaPpn: kode === 'contracted' ? deret(60, 50) : deret(0, 0),
    kas: kode === 'contracted' ? deret(40, 10) : deret(0, 0),
    piutang: kode === 'contracted' ? deret(20, 60) : deret(0, 0),
  });
  return {
    tahun: 2027,
    dari: 1,
    sampai: 3,
    dokumen: { id: 'd1', version: 1, status: 'berlaku' },
    tersedia: {
      invoice: [true, true, ...Array(10).fill(false)],
      kas: [true, true, ...Array(10).fill(false)],
    },
    catatan: [],
    target: '1000000000.00',
    serapan: {
      penjualanTanpaPpnYtd: '110000000.00',
      rasio: 0.11,
      warna: 'merah',
      peringatan: true,
    },
    pencapaian: {
      target: '1000000000.00',
      tingkat: [
        {
          kode: 'a',
          label: 'Carry Over + Berkontrak',
          utama: false,
          potensi: false,
          jumlah: '200000000.00',
          persen: 0.2,
          sisa: '800000000.00',
        },
        {
          kode: 'b',
          label: 'Ditambah Committed Work',
          utama: true,
          potensi: false,
          jumlah: '300000000.00',
          persen: 0.3,
          sisa: '700000000.00',
        },
        {
          kode: 'c',
          label: 'Ditambah Leads (potensi)',
          utama: false,
          potensi: true,
          jumlah: '400000000.00',
          persen: 0.4,
          sisa: '600000000.00',
        },
      ],
    },
    invoiceTerhadapProyek: [
      {
        kategori: 'carry_over',
        nilaiProyek: '0.00',
        invoiceTanpaPpn: '0.00',
        rasio: null,
        belumTertaut: 0,
      },
      {
        kategori: 'contracted',
        nilaiProyek: '200000000.00',
        invoiceTanpaPpn: '110000000.00',
        rasio: 0.55,
        belumTertaut: 1,
      },
    ],
    kategori: [blok('carry_over'), blok('contracted'), blok('committed'), blok('leads')],
    takTerpetakan: { invoice: kosong(), kas: kosong(), jumlahInvoice: 0 },
    total: {
      anggaran: deret(400, 400, 400),
      invoice: deret(60, 50),
      pajak: deret(0, 0),
      tanpaPpn: deret(60, 50),
      bulanPpnBelumTerisi: [],
      kas: deret(55, 10),
      kasTahunIni: deret(40, 10),
      kasTahunLalu: deret(15, 0),
      piutang: deret(5, 45),
      piutangAwal: null,
    },
    omzet: {
      tahunLalu: deret(15, 0),
      tahunIni: deret(40, 10),
      total: deret(55, 10),
      pendapatanDiakui: deret(60, 50),
      rasioKasTerhadapInvoice: 50 / 110,
      takDikenal: null,
    },
    proyek: {
      kosongSebab: null,
      baris: [
        {
          id: 'pr-1',
          kode: 'PGGT',
          nama: 'Autogate PGGT',
          kategori: 'contracted',
          invoice: '110000000.00',
          kas: '50000000.00',
          nilaiProyek: '200000000.00',
          invoiceTanpaPpn: '110000000.00',
          tertaut: true,
          rasioInvoice: 0.55,
          hppRencana: '80000000.00',
          marginRencana: { margin: '120000000.00', persen: 0.6, hppBelumDiisi: false },
          realisasi: {
            adaTransaksi: true,
            invoiceTanpaPpn: '110000000.00',
            hppRealisasi: '40000000.00',
            biaya: '45000000.00',
            margin: '65000000.00',
            persen: 0.5909,
          },
        },
      ],
      margin: [
        {
          kategori: 'contracted',
          nilaiProyek: '200000000.00',
          hppRencana: '80000000.00',
          marginRencana: { margin: '120000000.00', persen: 0.6, hppBelumDiisi: false },
          realisasi: {
            adaTransaksi: true,
            invoiceTanpaPpn: '110000000.00',
            hppRealisasi: '40000000.00',
            biaya: '45000000.00',
            margin: '65000000.00',
            persen: 0.5909,
          },
        },
        {
          kategori: 'leads',
          nilaiProyek: '0.00',
          hppRencana: '0.00',
          marginRencana: { margin: '0.00', persen: null, hppBelumDiisi: true },
          realisasi: {
            adaTransaksi: false,
            invoiceTanpaPpn: '0.00',
            hppRealisasi: '0.00',
            biaya: '0.00',
            margin: null,
            persen: null,
          },
        },
      ],
      invoiceTakTerpetakan: '0.00',
      jumlahInvoiceTakTerpetakan: 0,
    },
    ...sisa,
  };
}

async function gambar(p: ProfilSaya, l: LaporanPendapatan) {
  window.location.hash = '#/pend';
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
  const spy = vi.spyOn(api, 'ambilLaporanPendapatan').mockResolvedValue(l);
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <App />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { name: 'Penjualan: Invoice vs Penerimaan Kas' });
  await screen.findByText('Total: rencana, invoice, kas');
  return spy;
}

beforeEach(() => {
  window.location.hash = '#/pend';
});
afterEach(() => vi.restoreAllMocks());

describe('Pendapatan: Invoice vs Kas (US-58)', () => {
  it('menampilkan kategori, penerimaan kas dua komponen, dan bulan tanpa realisasi sebagai "—"', async () => {
    await gambar(profil('ama'), laporan());
    expect(screen.getAllByText('Berkontrak (Contracted Work)').length).toBeGreaterThan(0);
    expect(screen.getByText(/TOTAL PENERIMAAN KAS/)).toBeInTheDocument();
    expect(screen.getByText(/PENJUALAN DIAKUI/)).toBeInTheDocument();
    expect(screen.getByText(/tahun lalu/, { selector: 'b' })).toBeInTheDocument();
    const baris = screen.getByText(/TOTAL PENERIMAAN KAS/).closest('tr')!;
    // Jan 55.000.000, Feb 10.000.000, Mar "—", total 65.000.000
    const sel = within(baris)
      .getAllByRole('cell')
      .map((c) => c.textContent);
    expect(sel.slice(1, 5)).toEqual(['55.000.000', '10.000.000', '—', '65.000.000']);
    expect(screen.getByText('PGGT')).toBeInTheDocument();
  });

  it('margin rencana dan realisasi per proyek dan per kategori (US-99)', async () => {
    await gambar(profil('ama'), laporan());
    const proyek = screen.getByText('PGGT').closest('tr')!;
    const sel = within(proyek)
      .getAllByRole('cell')
      .map((c) => c.textContent);
    expect(sel).toContain('80.000.000');
    expect(sel).toContain('120.000.000');
    expect(sel).toContain('65.000.000');
    expect(sel).toContain('59,1%');
    const tabel = screen.getByRole('table', { name: 'Margin per kategori' });
    const leads = within(tabel).getByText(NAMA_KATEGORI.leads).closest('tr')!;
    expect(within(leads).getByText('belum ada transaksi bertag')).toBeInTheDocument();
    expect(within(leads).getByText('HPP belum diisi')).toBeInTheDocument();
  });

  it('PPN: invoice termasuk PPN, baris PPN terpisah, serapan dari penjualan tanpa PPN (K-53, K-54)', async () => {
    const base = laporan();
    await gambar(
      profil('ama'),
      laporan({
        total: {
          ...base.total,
          invoice: deret(111),
          pajak: deret(11),
          tanpaPpn: deret(100),
          anggaran: deret(100, 100, 100),
          bulanPpnBelumTerisi: [2],
        },
      }),
    );
    const ppn = screen.getByText('PPN atas penjualan').closest('tr')!;
    expect(within(ppn).getAllByRole('cell')[1]!.textContent).toBe('11.000.000');
    const dpp = screen.getByText(/PENJUALAN TANPA PPN/).closest('tr')!;
    expect(within(dpp).getAllByRole('cell')[1]!.textContent).toBe('100.000.000');
    expect(screen.getByText(/PPN belum terisi untuk Feb/)).toBeInTheDocument();
    expect(screen.getByText(/Target Penjualan tanpa PPN/)).toBeInTheDocument();
  });

  it('Ekspor PDF/Excel memakai rentang bulan terpilih (US-60)', async () => {
    await gambar(profil('ama'), laporan());
    const ambil = vi
      .spyOn(api, 'ambilBerkasLaporan')
      .mockResolvedValue({ blob: new Blob(['x']), nama: 'laporan.pdf' });
    URL.createObjectURL = vi.fn(() => 'blob:uji');
    URL.revokeObjectURL = vi.fn();
    await userEvent.click(screen.getByRole('button', { name: 'Ekspor PDF' }));
    expect(ambil).toHaveBeenCalledWith('revenue', 'year=2027&from=1&to=12', 'pdf');
  });

  it('tahun belum berlaku: catatan sebab dan angka realisasi "—"', async () => {
    const sebab =
      'Anggaran tahunan 2027 masih Penyusunan; realisasi ditarik setelah Berlaku (BR-25).';
    await gambar(
      profil('amf'),
      laporan({
        tersedia: { invoice: Array(12).fill(false), kas: Array(12).fill(false) },
        catatan: [sebab],
        omzet: {
          tahunLalu: kosong(),
          tahunIni: kosong(),
          total: kosong(),
          pendapatanDiakui: kosong(),
          rasioKasTerhadapInvoice: null,
          takDikenal: null,
        },
        proyek: {
          kosongSebab: sebab,
          baris: [],
          margin: [],
          invoiceTakTerpetakan: null,
          jumlahInvoiceTakTerpetakan: 0,
        },
      }),
    );
    expect(screen.getAllByText(sebab).length).toBeGreaterThanOrEqual(1);
    const baris = screen.getByText(/TOTAL PENERIMAAN KAS/).closest('tr')!;
    expect(within(baris).getAllByRole('cell')[1]!.textContent).toBe('—');
  });

  it('invoice belum terpetakan: baris tersendiri dan keterangan di rincian proyek', async () => {
    await gambar(
      profil('gaf'),
      laporan({
        takTerpetakan: { invoice: deret(7), kas: kosong(), jumlahInvoice: 1 },
        proyek: {
          kosongSebab: 'Invoice dari Jurnal belum terpetakan ke proyek.',
          baris: [],
          margin: [],
          invoiceTakTerpetakan: '7000000.00',
          jumlahInvoiceTakTerpetakan: 1,
        },
      }),
    );
    expect(screen.getByText('Belum terpetakan ke proyek')).toBeInTheDocument();
    expect(screen.getByText(/1 invoice belum terpetakan/)).toBeInTheDocument();
  });

  it('mengganti periode memanggil API dengan rentang baru', async () => {
    const spy = await gambar(profil('ama'), laporan());
    await userEvent.selectOptions(screen.getByLabelText('Bulan akhir'), '6');
    expect(spy).toHaveBeenLastCalledWith(2027, 1, 6);
  });
});
