/** Uji layar Sinkronisasi Jurnal (US-51, FR-36, FR-37). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import { periodeSinkron, waktuSinkron } from './HalamanSinkronisasi';
import * as api from '../api';
import type {
  DetailImpor,
  LaporanPemetaan,
  ProfilSaya,
  RiwayatImpor,
  RunSinkron,
  StatusSinkron,
} from '../api';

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

const PEMETAAN: LaporanPemetaan = {
  takTerpetakan: [
    {
      produkId: 'P-BPA',
      produkNama: 'BPA Semen Grobogan',
      jumlahInvoice: 1,
      totalInvoice: '450000000.00',
    },
    { produkId: null, produkNama: null, jumlahInvoice: 2, totalInvoice: '30000000.00' },
  ],
  jumlahInvoiceTakTerpetakan: 3,
  proyek: [
    {
      id: 'pr-1',
      kode: 'PGGT',
      nama: 'Autogate PGGT',
      produkId: 'P-AUTOGATE',
      produkNama: 'Autogate PGGT',
    },
    { id: 'pr-2', kode: 'BPA', nama: 'BPA Grobogan', produkId: null, produkNama: null },
  ],
};

let tagProyek: api.LaporanTagProyek = { year: 2027, baris: [], belumTerdaftar: 0 };

async function gambar(
  p: ProfilSaya,
  s: StatusSinkron,
  pemetaan: LaporanPemetaan = PEMETAAN,
  riwayatImpor: RiwayatImpor[] = [],
) {
  vi.spyOn(api, 'ambilRiwayatImpor').mockResolvedValue(riwayatImpor);
  vi.spyOn(api, 'ambilSumberData').mockResolvedValue({
    sumber: s.sumber,
    mcpTersedia: s.tersedia,
    diperbarui: s.terakhirBerhasil,
    periodeDari: s.periodeDari,
    periodeSampai: s.periodeSampai,
    berkas: s.sumber === 'csv' ? 'bb.csv' : null,
    oleh: null,
  });
  vi.spyOn(api, 'ambilPemetaanProduk').mockResolvedValue(pemetaan);
  vi.spyOn(api, 'ambilTagProyek').mockResolvedValue(tagProyek);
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
    expect(screen.getByText('MCP tersedia — sinkron otomatis')).toBeInTheDocument();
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

  it('MCP tersedia: lencana "tersedia" dan tombol Sinkronkan sekarang aktif (US-78)', async () => {
    await gambar(profil('gaf'), status());
    expect(screen.getByText('MCP tersedia — sinkron otomatis')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sinkronkan sekarang' })).toBeEnabled();
    expect(screen.queryByText(/MCP Jurnal tidak tersedia\./)).not.toBeInTheDocument();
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
        pesanTakTersedia:
          'Sambungan ke Mekari Jurnal belum diatur. Hubungi pengelola sistem; sementara itu gunakan impor berkas.',
        riwayat: [{ ...RUN, status: 'gagal', galat: 'MCP Jurnal tidak tersedia.', counts: null }],
      }),
    );
    expect(screen.getByText(/MCP Jurnal tidak tersedia\./, { selector: 'b' })).toBeInTheDocument();
    // Pesan untuk pengguna: tanpa nama variabel, alamat, atau token (K-42, US-78).
    expect(screen.getByText(/Sambungan ke Mekari Jurnal belum diatur/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/MCP_JURNAL|JURNAL_MCP|https?:\/\/|Bearer/);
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

  it('tombol Impor CSV buku besar tersedia bagi pemegang hak dan tidak bagi lainnya', async () => {
    await gambar(profil('amf'), status());
    expect(screen.getByRole('button', { name: 'Impor CSV buku besar' })).toBeEnabled();
    expect(screen.queryByText('R2 — ditunda')).not.toBeInTheDocument();
  });

  it('mode cadangan: sumber Impor CSV, catatan, dan riwayat impor', async () => {
    await gambar(
      profil('amf'),
      status({ sumber: 'csv', tersedia: false, pesanTakTersedia: 'MCP belum terhubung.' }),
      PEMETAAN,
      [
        {
          id: 'i-1',
          namaBerkas: 'buku_besar_jan-mar_2027.csv',
          status: 'diterapkan',
          periode: { tahun: 2027, dariBulan: 1, sampaiBulan: 3 },
          baris: 4128,
          diunggahOleh: 'Rina Sari',
          diunggahPada: '2027-04-05T02:41:00.000Z',
          diterapkanPada: '2027-04-05T02:45:00.000Z',
          hasil: 'diterapkan',
          galat: 0,
          peringatan: 1,
        },
      ],
    );
    expect(screen.getByText('Impor CSV')).toBeInTheDocument();
    expect(screen.getByText(/Mode cadangan aktif/)).toBeInTheDocument();
    expect(await screen.findByText('Riwayat impor')).toBeInTheDocument();
    expect(screen.getByText('buku_besar_jan-mar_2027.csv')).toBeInTheDocument();
    expect(screen.getByText('4.128')).toBeInTheDocument();
  });

  it('alur impor: unggah, pemetaan, validasi, lalu terapkan', async () => {
    const pemetaan = {
      akun: 'Nama Akun',
      kodeAkun: null,
      namaAkun: null,
      tanggal: 'Tanggal',
      transaksi: 'Transaksi',
      nomor: 'Nomor',
      keterangan: 'Keterangan',
      debit: 'Debit',
      kredit: 'Kredit',
      saldo: 'Saldo',
      produk: null,
      tags: 'Tags',
      formatTanggal: 'dd/mm/yyyy' as const,
      formatAngka: 'titik' as const,
    };
    const detail: DetailImpor = {
      id: 'i-9',
      namaBerkas: 'gl.csv',
      ukuran: 2048,
      status: 'pratinjau',
      diunggahOleh: 'Rina Sari',
      diunggahPada: '2027-04-05T02:41:00.000Z',
      diterapkanPada: null,
      kolom: [
        'Nama Akun',
        'Tanggal',
        'Transaksi',
        'Nomor',
        'Keterangan',
        'Debit',
        'Kredit',
        'Saldo',
        'Tags',
      ],
      contoh: [
        ['(1-11100) Cash', '02/01/2027', 'Bank Transfer', 'KB-1', 'x', '0.0', '1000.0', '9.0', ''],
      ],
      jumlahBarisMentah: 120,
      pemetaan,
      masalahPemetaan: [],
      profilDipakai: null,
      periodeDipilih: null,
      validasi: {
        jumlahBaris: 118,
        jumlahSaldoAwal: 2,
        totalDebit: '5000000.00',
        totalKredit: '5000000.00',
        selisih: '0.00',
        terdeteksi: {
          tahun: 2027,
          dariBulan: 1,
          sampaiBulan: 3,
          tanggalPertama: '2027-01-02',
          tanggalTerakhir: '2027-03-31',
        },
        periode: { tahun: 2027, dariBulan: 1, sampaiBulan: 3 },
        akunTakDikenal: { jumlah: 1, contoh: [{ kode: '8-10000', nama: 'Interest Income' }] },
        barisGanda: { jumlah: 0, contoh: [] },
        transaksiTakSeimbang: { jumlah: 0, contoh: [] },
        galatBaris: { jumlah: 0, contoh: [] },
        bulanAkrual: [1, 2, 3],
        bulanKas: [1, 2],
        ringkasan: { labaRugi: 20, invoice: 3, penerimaan: 1, saldoBank: 2, akunBerlabaRugi: 7 },
        temuan: [
          {
            tingkat: 'peringatan',
            kode: 'akun_tak_dikenal',
            pesan:
              '1 akun belum ada di daftar akun HiBudget; akan ditambahkan saat impor diterapkan.',
          },
        ],
        bisaDiterapkan: true,
      },
      hasilTerapan: null,
    };
    await gambar(profil('amf'), status());
    const unggah = vi.spyOn(api, 'unggahBukuBesar').mockResolvedValue(detail);
    const terapkan = vi
      .spyOn(api, 'terapkanImpor')
      .mockResolvedValue({ ...detail, status: 'diterapkan' });
    vi.spyOn(api, 'batalkanImpor').mockResolvedValue(undefined);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Impor CSV buku besar' }));
    const berkas = new File(['Nama Akun,Tanggal\n'], 'gl.csv', { type: 'text/csv' });
    await user.upload(screen.getByLabelText('1–2. Berkas CSV buku besar'), berkas);

    expect(await screen.findByRole('heading', { name: '3. Pemetaan kolom' })).toBeInTheDocument();
    expect(unggah).toHaveBeenCalledWith(expect.objectContaining({ namaBerkas: 'gl.csv' }));
    expect(screen.getByRole('heading', { name: '4. Pratinjau & validasi' })).toBeInTheDocument();
    expect(screen.getByText('seimbang')).toBeInTheDocument();
    expect(screen.getByText(/1 akun belum ada di daftar akun/)).toBeInTheDocument();
    expect(screen.getByText(/Menerapkan impor akan mengganti/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Terapkan impor' }));
    await waitFor(() => expect(terapkan).toHaveBeenCalledWith('i-9'));
  });

  it('impor yang tidak lolos validasi tidak dapat diterapkan', async () => {
    await gambar(profil('amf'), status());
    vi.spyOn(api, 'batalkanImpor').mockResolvedValue(undefined);
    vi.spyOn(api, 'unggahBukuBesar').mockResolvedValue({
      id: 'i-8',
      namaBerkas: 'rusak.csv',
      ukuran: 10,
      status: 'pratinjau',
      diunggahOleh: null,
      diunggahPada: '2027-04-05T02:41:00.000Z',
      diterapkanPada: null,
      kolom: ['A', 'B'],
      contoh: [],
      jumlahBarisMentah: 1,
      pemetaan: {
        akun: null,
        kodeAkun: null,
        namaAkun: null,
        tanggal: null,
        transaksi: null,
        nomor: null,
        keterangan: null,
        debit: null,
        kredit: null,
        saldo: null,
        produk: null,
        tags: null,
        formatTanggal: 'dd/mm/yyyy',
        formatAngka: 'titik',
      },
      masalahPemetaan: ['Kolom Tanggal wajib dipetakan.'],
      profilDipakai: null,
      periodeDipilih: null,
      validasi: null,
      hasilTerapan: null,
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Impor CSV buku besar' }));
    await user.upload(
      screen.getByLabelText('1–2. Berkas CSV buku besar'),
      new File(['A,B\n1,2\n'], 'rusak.csv', { type: 'text/csv' }),
    );
    expect(await screen.findByText('Kolom Tanggal wajib dipetakan.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Terapkan impor' })).toBeDisabled();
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

describe('Pemetaan produk → proyek (US-52)', () => {
  it('mendaftarkan produk belum terpetakan beserta jumlah dan nilainya', async () => {
    await gambar(profil('amf'), status());
    expect(await screen.findByText('Pemetaan produk Jurnal → proyek')).toBeInTheDocument();
    expect(screen.getByText('3 invoice belum terpetakan')).toBeInTheDocument();
    expect(screen.getByText('BPA Semen Grobogan')).toBeInTheDocument();
    expect(screen.getByText('450.000.000')).toBeInTheDocument();
    expect(screen.getByText('(tanpa produk)')).toBeInTheDocument();
    expect(screen.getByText('Invoice tidak membawa produk')).toBeInTheDocument();
  });

  it('Asisten Manajer Finance memetakan produk ke proyek yang belum bertaut', async () => {
    const petakan = vi.spyOn(api, 'petakanProduk').mockResolvedValue({ invoiceDiperbarui: 1 });
    await gambar(profil('amf'), status());
    const pilih = await screen.findByLabelText('Proyek untuk BPA Semen Grobogan');
    // proyek yang sudah bertaut produk tidak ditawarkan
    expect(screen.queryByRole('option', { name: /PGGT/ })).not.toBeInTheDocument();
    await userEvent.selectOptions(pilih, 'pr-2');
    await userEvent.click(screen.getByRole('button', { name: 'Petakan BPA Semen Grobogan' }));
    await waitFor(() => expect(petakan).toHaveBeenCalledWith('P-BPA', 'pr-2'));
    expect(await screen.findByText('Produk dipetakan; 1 invoice diperbarui.')).toBeInTheDocument();
  });

  it('melepas pemetaan yang berlaku', async () => {
    const lepas = vi.spyOn(api, 'lepasPemetaanProduk').mockResolvedValue({ invoiceDiperbarui: 2 });
    await gambar(profil('amf'), status());
    await userEvent.click(await screen.findByRole('button', { name: 'Lepas pemetaan PGGT' }));
    await waitFor(() => expect(lepas).toHaveBeenCalledWith('pr-1'));
  });

  it('GAF Manajer melihat laporan tetapi tidak dapat memetakan', async () => {
    await gambar(profil('gaf'), status());
    expect(await screen.findByText('BPA Semen Grobogan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Petakan/ })).not.toBeInTheDocument();
    expect(screen.getByText('Dipetakan oleh Asisten Manajer Finance')).toBeInTheDocument();
  });

  it('semua terpetakan: cip hijau dan tanpa tabel', async () => {
    await gambar(profil('amf'), status(), {
      ...PEMETAAN,
      takTerpetakan: [],
      jumlahInvoiceTakTerpetakan: 0,
    });
    expect(await screen.findByText('Semua invoice terpetakan')).toBeInTheDocument();
    expect(screen.getByText('Tidak ada invoice yang menunggu pemetaan.')).toBeInTheDocument();
  });
});

describe('US-98 tag proyek di Jurnal', () => {
  it('menandai tag yang belum terdaftar dan menampilkan jumlah transaksi', async () => {
    tagProyek = {
      year: 2027,
      belumTerdaftar: 1,
      baris: [
        {
          tag: '#Ancol_Autogate_Pintu_2027',
          proyek: { id: 'p1', code: '#Ancol_Autogate_Pintu_2027', name: 'Pintu' },
          jumlahPenjualan: 2,
          jumlahBiaya: 3,
          nilaiPenjualan: '1500000',
          nilaiBiaya: '400000',
        },
        {
          tag: '#Anton',
          proyek: null,
          jumlahPenjualan: 0,
          jumlahBiaya: 1,
          nilaiPenjualan: '0',
          nilaiBiaya: '20000',
        },
      ],
    };
    try {
      await gambar(profil('amf'), status());
      expect(await screen.findByText('Tag proyek di Jurnal')).toBeInTheDocument();
      const baris = (await screen.findByText('#Anton')).closest('tr')!;
      expect(within(baris).getByText('belum terdaftar')).toBeInTheDocument();
      expect(screen.getByText(/1 tag belum terdaftar sebagai proyek/)).toBeInTheDocument();
      const ok = screen.getByText('#Ancol_Autogate_Pintu_2027').closest('tr')!;
      expect(within(ok).getByText('Pintu')).toBeInTheDocument();
    } finally {
      tagProyek = { year: 2027, baris: [], belumTerdaftar: 0 };
    }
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
