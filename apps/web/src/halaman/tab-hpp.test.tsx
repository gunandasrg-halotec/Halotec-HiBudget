/** Uji tab HPP: HPP proyek (proyeksi hanya-baca) dan HPP umum manual (US-94, K-58). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { BarisTab, RingkasanAnggaranTahunan, RingkasanProyek } from '../api';
import { gambarLayar, profil } from './uji-bantu';

const nol = () => Array.from({ length: 12 }, () => '0.00');
const bulan = (jan: string) => nol().map((v, i) => (i === 0 ? jan : v));

function dok(isi = true): RingkasanAnggaranTahunan {
  return {
    id: 'd-1',
    year: 2027,
    version: 1,
    status: isi ? 'draf' : 'diajukan',
    statusTampil: isi ? 'draf' : 'diajukan',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: null,
    catatanBukaKembali: null,
    catatanTolak: null,
    hak: { isi, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
  } as RingkasanAnggaranTahunan;
}

// 5-31100: efektif 130 (HPP umum 100 + proyeksi 30).
const BARIS: BarisTab[] = [
  {
    accountId: 'a-1',
    code: '5-31100',
    name: 'Subkontraktor',
    type: 'cogs',
    location: 'bersama',
    kelompok: null,
    induk: { code: '5-30000', name: 'Wages' },
    category: null,
    bulan: bulan('130000000.00'),
    total: '130000000.00',
    bulanProyek: bulan('30000000.00'),
    bolehSunting: true,
  },
];

function proyek(
  id: string,
  code: string,
  name: string,
  category: RingkasanProyek['category'],
  hppJan: string,
): RingkasanProyek {
  const adaHpp = Number(hppJan) > 0;
  return {
    id,
    code,
    name,
    client: null,
    projectType: null,
    startYear: 2027,
    jurnalProductName: null,
    akun: { id: 'r-1', code: '4-10000', name: 'Sales' },
    category,
    bulan: bulan('100000000.00'),
    nilai: '100000000.00',
    hpp: adaHpp
      ? [
          {
            accountId: 'a-1',
            code: '5-31100',
            name: 'Subkontraktor',
            bulan: bulan(hppJan),
            total: hppJan,
          },
        ]
      : [],
    hppBulan: bulan(hppJan),
    hppTotal: hppJan,
    margin: { margin: '0.00', persen: null, hppBelumDiisi: !adaHpp },
    realisasi: {
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
      margin: null,
      persen: null,
    },
  };
}

async function buka(isi = true, daftar: RingkasanProyek[] = []) {
  vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok(isi));
  vi.spyOn(api, 'ambilAkun').mockResolvedValue({ sinkronTerakhir: null, akun: [] });
  vi.spyOn(api, 'ambilProyek').mockResolvedValue({ tahun: 2027, proyek: daftar, ringkasan: [] });
  vi.spyOn(api, 'ambilBarisAnggaran').mockResolvedValue({
    tahun: 2027,
    dokumen: { id: 'd-1', version: 1, status: 'draf' },
    tab: 'hpp',
    baris: BARIS,
  });
  gambarLayar('tahunan', profil());
  await userEvent.click(await screen.findByRole('tab', { name: 'HPP' }));
  await screen.findByText('HPP umum — diisi manual per akun (5-00000)');
}

afterEach(() => vi.restoreAllMocks());

const DAFTAR = [
  proyek('p-1', 'P-A', 'Proyek Berkontrak', 'contracted', '30000000.00'),
  proyek('p-2', 'P-B', 'Proyek Leads', 'leads', '99000000.00'),
  proyek('p-3', 'P-C', 'Proyek Kosong', 'committed', '0.00'),
];

describe('Tab HPP: HPP proyek dan HPP umum (US-94)', () => {
  it('kartu ringkasan: rencana penjualan tanpa Leads, HPP proyek, HPP umum, total, laba kotor', async () => {
    await buka(true, DAFTAR);
    const ringkas = await screen.findByRole('table', { name: 'Ringkasan HPP' });
    const baris = (teks: string) => within(ringkas).getByText(teks).closest('tr')!;
    // Rencana penjualan: Berkontrak + Committed (Leads dikecualikan) = 200 jt.
    expect(
      within(baris('Rencana penjualan (nilai proyek, tanpa Leads)')).getByText('200.000.000'),
    ).toBeInTheDocument();
    // HPP proyek tanpa Leads: 30 jt (15%); HPP umum 100 jt (50%); total 130 jt (65%).
    const hppProyek = baris('HPP proyek (proyeksi, tanpa Leads)');
    expect(within(hppProyek).getByText('30.000.000')).toBeInTheDocument();
    expect(within(hppProyek).getByText('15%')).toBeInTheDocument();
    const umum = baris('HPP umum (manual)');
    expect(within(umum).getByText('100.000.000')).toBeInTheDocument();
    expect(within(umum).getByText('50%')).toBeInTheDocument();
    expect(
      within(baris('Total HPP (ke Laba Rugi dan Anggaran Kas)')).getByText('130.000.000'),
    ).toBeInTheDocument();
    expect(within(baris('Laba kotor rencana')).getByText('70.000.000')).toBeInTheDocument();
    expect(within(baris('Laba kotor rencana')).getByText('35%')).toBeInTheDocument();
  });

  it('HPP proyek awal terlipat; dapat dibuka per kategori, proyek, lalu akun; hanya-baca', async () => {
    await buka(true, DAFTAR);
    const tabel = await screen.findByRole('table', { name: 'HPP proyek' });
    const tombolKategori = within(tabel).getByRole('button', { name: /Buka Berkontrak/ });
    expect(tombolKategori).toHaveAttribute('aria-expanded', 'false');
    expect(within(tabel).queryByText('Proyek Berkontrak')).not.toBeInTheDocument();
    await userEvent.click(tombolKategori);
    expect(within(tabel).getByText('Proyek Berkontrak')).toBeInTheDocument();
    const tombolProyek = within(tabel).getByRole('button', { name: 'Buka proyek P-A' });
    expect(tombolProyek).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(tombolProyek);
    expect(within(tabel).getByText('5-31100')).toBeInTheDocument();
    expect(within(tabel).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(tabel).getByText('Proyek Berkontrak').closest('tr')).toBeInTheDocument();
  });

  it('proyek Leads diberi penanda "di luar rencana" dan tidak dihitung ke total', async () => {
    await buka(true, DAFTAR);
    const tabel = await screen.findByRole('table', { name: 'HPP proyek' });
    expect(within(tabel).getByText('di luar rencana')).toBeInTheDocument();
    const total = within(tabel)
      .getByText(/TOTAL HPP PROYEK/)
      .closest('tr')!;
    expect(within(total).getAllByText('30.000.000').length).toBeGreaterThan(0);
    expect(within(total).queryByText('129.000.000')).not.toBeInTheDocument();
  });

  it('kategori tanpa proyek tampil 0 dengan tautan "+ Tambah proyek"; proyek tanpa HPP ditandai', async () => {
    await buka(true, DAFTAR);
    const tabel = await screen.findByRole('table', { name: 'HPP proyek' });
    await userEvent.click(within(tabel).getByRole('button', { name: /Buka Carry Over/ }));
    const tautan = within(tabel).getByRole('link', { name: '+ Tambah proyek' });
    expect(tautan).toHaveAttribute('href', '#/proyek');
    await userEvent.click(within(tabel).getByRole('button', { name: /Buka Committed/ }));
    expect(within(tabel).getByText('HPP belum diisi')).toBeInTheDocument();
  });

  it('HPP umum = nilai efektif − proyeksi: sel menampilkan 100 jt dan dapat diisi', async () => {
    await buka(true, DAFTAR);
    expect(screen.getByLabelText('5-31100 Jan')).toHaveValue('100.000.000');
    const ubah = vi.spyOn(api, 'ubahBarisAnggaran').mockResolvedValue({ diubah: 1 });
    const sel = screen.getByLabelText('5-31100 Feb');
    await userEvent.type(sel, '5.000{Enter}');
    expect(ubah).toHaveBeenCalledWith(2027, [
      { accountId: 'a-1', category: null, month: 2, amount: '5000.00' },
    ]);
    expect(screen.getByText('TOTAL HPP UMUM')).toBeInTheDocument();
  });

  it('terkunci: HPP umum tidak dapat diisi', async () => {
    await buka(false, DAFTAR);
    expect(screen.getByLabelText('5-31100 Jan')).toBeDisabled();
  });

  it('HPP umum kosong tetap dapat diisi saat belum ada proyek', async () => {
    await buka(true, []);
    expect(screen.getByLabelText('5-31100 Mar')).toBeEnabled();
  });
});
