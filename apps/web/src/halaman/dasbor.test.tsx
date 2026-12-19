/** Uji layar Dasbor (US-53…US-55, FR-46…FR-57). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import { dasborKosong, gambarLayar, profil } from './uji-bantu';

afterEach(() => vi.restoreAllMocks());

const nol = Array.from({ length: 12 }, () => '0.00');

function dasborBerisi(sisa: Partial<api.Dasbor> = {}): api.Dasbor {
  const dasar = dasborKosong();
  const juta = (n: number) => String(n * 1_000_000);
  return dasborKosong({
    periode: {
      ...dasar.periode,
      terealisasi: [1, 2, 3],
      status: 'sebagian',
    },
    dokumen: { status: 'berlaku' },
    realisasi: { tersedia: true, sebab: null, bulanTerakhir: 3 },
    pendapatan: {
      anggaran: nol.map(() => juta(100)),
      invoice: [juta(80), juta(60), juta(70), ...Array(9).fill(null)],
      kasIni: [juta(30), juta(40), juta(0), ...Array(9).fill(null)],
      kasLalu: [juta(50), juta(10), juta(0), ...Array(9).fill(null)],
      anggaranPeriode: juta(1200),
      pendapatan: juta(210),
      pajak: juta(21),
      pendapatanTanpaPpn: juta(189),
      omzet: juta(130),
      omzetTahunIni: juta(70),
      omzetTahunLalu: juta(60),
      piutangAkhir: juta(280),
      piutangAwal: juta(200),
      target: juta(1200 * 4),
      penjualanTanpaPpnYtd: juta(210),
      rasioPendapatan: 0.175,
      rasioTertagih: 1 / 3,
      kategori: [
        {
          kategori: 'contracted',
          anggaran: juta(1200),
          invoice: juta(210),
          kas: juta(70),
        },
        {
          kategori: 'committed',
          anggaran: '0.00',
          invoice: null,
          kas: null,
        },
      ],
      kategoriTakTerpetakan: null,
    },
    ...sisa,
  });
}

describe('Dasbor — Pendapatan (US-53)', () => {
  it('menampilkan empat indikator, penerimaan kas dua komponen, dan judul periode', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['amf'] }), 'berlaku');
    expect(await screen.findByText(/Penjualan — target, rencana, dan realisasi/)).toBeTruthy();
    expect(screen.getAllByText(/Tahun 2027 \(Jan–Des\)/).length).toBeGreaterThan(0);
    // 210.000.000 penjualan; penerimaan kas 130.000.000 = 60 (tahun lalu) + 70 (tahun ini); tidak dijumlah.
    expect(screen.getAllByText('210.000.000').length).toBeGreaterThan(0);
    expect(screen.getByText('130.000.000')).toBeTruthy();
    expect(
      screen.getByText(/Pembayaran invoice tahun lalu/, { selector: 'b' }).closest('div')!
        .textContent,
    ).toContain('60.000.000');
    expect(screen.getByText('280.000.000')).toBeTruthy();
    // Periode sebagian: serapan terhadap anggaran periode penuh.
    expect(screen.getByText(/realisasi baru tersedia Jan–Mar 2027/)).toBeTruthy();
  });

  it('kategori tanpa anggaran diberi keterangan', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['amf'] }), 'berlaku');
    const baris = await waitFor(() => {
      const el = document.querySelector('[data-kategori="committed"]');
      if (!el) throw new Error('belum tampil');
      return el as HTMLElement;
    });
    expect(within(baris).getByText('Belum ada realisasi pada periode ini.')).toBeTruthy();
  });

  it('tanpa realisasi: angka realisasi "—" dan pemberitahuan, bukan nol (FR-53)', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(
      dasborKosong({
        realisasi: {
          tersedia: false,
          sebab: 'Anggaran tahunan 2027 masih Draf; realisasi ditarik setelah Berlaku (BR-25).',
          bulanTerakhir: null,
        },
      }),
    );
    gambarLayar('dasbor', profil({ peran: ['amf'] }));
    expect(await screen.findByText(/Realisasi belum tersedia/)).toBeTruthy();
    expect(screen.getByText(/BR-25/)).toBeTruthy();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
  });

  it('mengganti periode memanggil API dengan periode itu', async () => {
    const spy = vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['amf'] }), 'berlaku');
    await screen.findByText(/Penjualan — target, rencana, dan realisasi/);
    await userEvent.click(screen.getByRole('button', { name: 'Kwartal 2' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(2027, 'kw2'));
  });
});

describe('Dasbor — Biaya dan laba (US-54)', () => {
  const biaya = (): api.BiayaLabaDasbor => ({
    hpp: {
      anggaranBulan: nol.map(() => '30000000.00'),
      realisasiBulan: ['25000000', '20000000', ...Array(10).fill(null)],
      anggaranPeriode: '360000000.00',
      realisasi: '45000000.00',
      rasio: 0.125,
      kelompok: [
        {
          kode: 'G-PURCH',
          nama: 'Purchasing',
          anggaran: '240000000.00',
          realisasi: '45000000.00',
          rasio: 0.1875,
        },
        {
          kode: 'G-FRT',
          nama: 'Freight In',
          anggaran: '120000000.00',
          realisasi: '0.00',
          rasio: 0,
        },
      ],
    },
    opex: {
      anggaranBulan: nol.map(() => '10000000.00'),
      realisasiBulan: ['5000000', '5000000', ...Array(10).fill(null)],
      anggaranPeriode: '120000000.00',
      realisasi: '10000000.00',
      rasio: 10 / 120,
      kelompok: [],
    },
    labaKotor: { anggaran: '1000000000.00', realisasi: '95000000.00' },
    labaOperasional: { anggaran: '880000000.00', realisasi: '-5000000.00' },
    rasioHppTerhadapPendapatan: 0.32,
    rasioOpexTerhadapPendapatan: 0.07,
  });

  it('memisahkan HPP dan operasional, laba kotor dan operasional, serapan per kelompok', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi({ biaya: biaya() }));
    gambarLayar('dasbor', profil({ peran: ['gaf'] }), 'berlaku');
    expect(await screen.findByText(/Biaya dan laba — HPP/)).toBeTruthy();
    expect(screen.getByText('HPP — biaya proyek')).toBeTruthy();
    expect(screen.getByText('Beban operasional')).toBeTruthy();
    expect(screen.getByText('Laba kotor (penjualan tanpa PPN − HPP)')).toBeTruthy();
    expect(screen.getByText('95.000.000')).toBeTruthy();
    // Laba operasional negatif diberi penanda.
    expect(screen.getByText('-5.000.000').className).toContain('text-bahaya');
    const baris = document.querySelector('[data-kelompok="G-FRT"]') as HTMLElement;
    // Serapan 0% ≠ "—" dan memunculkan peringatan serapan rendah.
    expect(within(baris).getByText('0%')).toBeTruthy();
    expect(within(baris).getByText('serapan rendah')).toBeTruthy();
  });

  it('tanpa realisasi: kartu menampilkan anggaran periode, tabel realisasi "—"', async () => {
    const b = biaya();
    b.hpp = { ...b.hpp, realisasi: null, rasio: null, realisasiBulan: Array(12).fill(null) };
    b.hpp.kelompok = b.hpp.kelompok.map((k) => ({ ...k, realisasi: null, rasio: null }));
    b.labaKotor.realisasi = null;
    b.labaOperasional.realisasi = null;
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi({ biaya: b }));
    gambarLayar('dasbor', profil({ peran: ['gaf'] }), 'berlaku');
    await screen.findByText(/Biaya dan laba — HPP/);
    const baris = document.querySelector('[data-kelompok="G-PURCH"]') as HTMLElement;
    expect(within(baris).getAllByText('—').length).toBe(2);
    expect(screen.getAllByText('Anggaran periode').length).toBeGreaterThanOrEqual(3);
  });
});

describe('Dasbor — Kas, CAPEX, status dokumen, pesan peran (US-55)', () => {
  const kasIsi = (): api.KasCapexDasbor => ({
    proyeksiBulan: ['500000000.00', '500000000.00', '480000000.00'],
    realisasiBulan: ['520000000.00', '480000000.00', null],
    saldo: {
      bulan: 2,
      proyeksi: '500000000.00',
      realisasi: '480000000.00',
      selisih: '-20000000.00',
    },
    capex: { anggaran: '200000000.00', realisasi: '80000000.00', rasio: 0.4 },
  });
  const statusKas = ['ditutup', 'disetujui', 'diajukan', 'draf', ...Array(8).fill(null)];

  it('saldo kas akhir dengan selisih proyeksi dan CAPEX; status dokumen 12 bulan', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(
      dasborBerisi({
        kas: kasIsi(),
        statusDokumen: { tahunan: 'berlaku', kas: statusKas },
      }),
    );
    gambarLayar('dasbor', profil({ peran: ['gaf'] }), 'berlaku');
    expect(await screen.findByText('Saldo kas akhir Feb')).toBeTruthy();
    expect(screen.getByText('480.000.000')).toBeTruthy();
    expect(screen.getByText(/-20.000.000/)).toBeTruthy();
    expect(screen.getByText('80.000.000')).toBeTruthy();
    expect(screen.getByText(/Anggaran 200.000.000 · 40%/)).toBeTruthy();
    // Status dokumen.
    const tahunan = document.querySelector('[data-dokumen="tahunan"]') as HTMLElement;
    expect(within(tahunan).getByText('Berlaku')).toBeTruthy();
    const feb = document.querySelector('[data-dokumen="kas-2"]') as HTMLElement;
    expect(within(feb).getByText('Disetujui')).toBeTruthy();
    expect(
      within(document.querySelector('[data-dokumen="kas-12"]') as HTMLElement).getByText(
        'Belum dibuat',
      ),
    ).toBeTruthy();
  });

  it('tanpa saldo bank: hanya proyeksi dengan keterangan', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['gaf'] }), 'berlaku');
    expect(await screen.findByText(/Saldo kas akhir Des \(proyeksi\)/)).toBeTruthy();
    expect(screen.getByText(/Realisasi dari saldo bank di Jurnal belum tersedia/)).toBeTruthy();
  });

  it('Asisten Manajer Finance melihat dokumen draf sebagai tugas', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(
      dasborBerisi({ statusDokumen: { tahunan: 'draf', kas: statusKas } }),
    );
    gambarLayar('dasbor', profil({ peran: ['amf'] }));
    const tugas = await screen.findByText(/Tugas Anda:/);
    expect(tugas.parentElement?.textContent).toContain('Anggaran Tahunan 2027');
  });

  it('pengguna bercakupan kantor melihat pembatasan cakupan, bukan tugas', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['staff_mdn'], cakupan: 'medan' }));
    expect(await screen.findByText(/Cakupan Anda/)).toBeTruthy();
    expect(screen.getAllByText(/Kantor Medan/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Tugas Anda:/)).toBeNull();
  });

  it('penyetuju melihat jumlah dokumen yang menunggu', async () => {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 2,
      dokumen: [],
    });
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['gaf'] }), 'berlaku');
    expect(await screen.findByText('2 dokumen menunggu persetujuan Anda.')).toBeTruthy();
  });
});
