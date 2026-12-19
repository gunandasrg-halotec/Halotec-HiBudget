/** Pembantu uji layar Sprint 2: profil, tiruan API dasar, dan penggambaran App. */
import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import * as api from '../api';
import type { ProfilSaya } from '../api';

export function profil(sisa: Partial<ProfilSaya> = {}): ProfilSaya {
  return {
    id: 'p-uji',
    email: 'uji@halotec.co.id',
    nama: 'Pengguna Uji',
    peran: ['amf'],
    cakupan: 'all',
    super: false,
    ...sisa,
  };
}

const deretNol = (): api.DeretLabaRugi => ({
  bulan: Array.from({ length: 12 }, () => '0.00'),
  total: '0.00',
});

export function labaRugiKosong(sisa: Partial<api.LabaRugi> = {}): api.LabaRugi {
  return {
    tahun: 2027,
    dokumen: { id: 'd-1', version: 1, status: 'draf' },
    pendapatan: { akun: [], total: deretNol() },
    hpp: { kelompok: [], total: deretNol() },
    opex: { kelompok: [], total: deretNol() },
    lain: { kelompok: [], pendapatanLain: deretNol(), bebanLain: deretNol() },
    labaKotor: deretNol(),
    labaOperasional: deretNol(),
    labaSebelumPajak: deretNol(),
    capex: deretNol(),
    ...sisa,
  };
}

/** Anggaran kas tahunan kosong (US-35); `sisa` menimpa sebagian. */
export function kasTahunanKosong(sisa: Partial<api.KasTahunan> = {}): api.KasTahunan {
  const nol = Array.from({ length: 12 }, () => '0.00');
  const kode: api.KodeBagianKas[] = ['B1', 'B2', 'B3', 'D1', 'D2', 'D3', 'D4'];
  return {
    tahun: 2027,
    dokumen: { id: 'd-1', version: 1, status: 'draf' },
    bolehIsi: false,
    saldoAwalTahun: { nilai: '0.00', keterangan: 'Saldo bank akhir Des 2026' },
    bagian: kode.map((k) => ({
      kode: k,
      label: `${k}. Bagian ${k}`,
      sumber: 'anggaran',
      keterangan: '',
      baris: [],
      kelompok: [],
      bulan: nol,
      total: '0.00',
    })),
    saldoAwal: nol,
    penerimaan: { bulan: nol, total: '0.00' },
    tersedia: nol,
    pengeluaran: { bulan: nol, total: '0.00' },
    surplus: { bulan: nol, total: '0.00' },
    saldoAkhir: nol,
    saldoTerendah: { bulan: 1, nilai: '0.00' },
    memo: { piutang: null, piutangAwal: null, hutang: null, bawaanTahunLalu: null },
    ...sisa,
  };
}

/** Dokumen anggaran kas bulanan kosong (US-42); `sisa` menimpa sebagian. */
export function kasBulananKosong(
  sisa: Partial<api.RincianAnggaranKas> = {},
): api.RincianAnggaranKas {
  const nol = '0.00';
  return {
    id: 'k-1',
    year: 2027,
    month: 1,
    status: 'draf',
    statusTampil: 'Draf',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    catatanTolak: null,
    catatanBukaKembali: null,
    hak: { ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    bolehSunting: false,
    saldoAwalBulan: '850000000.00',
    saldoAkhirBulan: '850000000.00',
    minggu: Array.from({ length: 4 }, () => ({
      awal: '850000000.00',
      penerimaan: nol,
      tersedia: '850000000.00',
      pengeluaran: nol,
      akhir: '850000000.00',
    })),
    totalPenerimaan: nol,
    totalPengeluaran: nol,
    totalDiLuarAnggaran: nol,
    penerimaan: [],
    pengeluaran: [],
    ...sisa,
  };
}

export function biayaKosong(sisa: Partial<api.BiayaDasbor> = {}): api.BiayaDasbor {
  return {
    anggaranBulan: Array.from({ length: 12 }, () => '0.00'),
    realisasiBulan: Array.from({ length: 12 }, () => null),
    anggaranPeriode: '0.00',
    realisasi: null,
    rasio: null,
    kelompok: [],
    ...sisa,
  };
}

/** Dasbor tanpa realisasi (US-53); `sisa` menimpa sebagian. */
export function dasborKosong(sisa: Partial<api.Dasbor> = {}): api.Dasbor {
  const nol = Array.from({ length: 12 }, () => '0.00');
  return {
    tahun: 2027,
    periode: {
      kode: 'tahun',
      label: '1 Tahun',
      dari: 1,
      sampai: 12,
      bulan: Array.from({ length: 12 }, (_, i) => i + 1),
      terealisasi: [],
      status: 'kosong',
    },
    dokumen: { status: 'draf' },
    realisasi: { tersedia: false, sebab: null, bulanTerakhir: null },
    pendapatan: {
      anggaran: nol,
      invoice: nol.map(() => null),
      kasIni: nol.map(() => null),
      kasLalu: nol.map(() => null),
      anggaranPeriode: '0.00',
      pendapatan: null,
      pajak: null,
      pendapatanTanpaPpn: null,
      omzet: null,
      omzetTahunIni: null,
      omzetTahunLalu: null,
      piutangAkhir: null,
      piutangAwal: '0.00',
      target: null,
      penjualanTanpaPpnYtd: null,
      rasioPendapatan: null,
      rasioTertagih: null,
      kategori: [],
      kategoriTakTerpetakan: null,
    },
    biaya: {
      hpp: biayaKosong(),
      opex: biayaKosong(),
      labaKotor: { anggaran: '0.00', realisasi: null },
      labaOperasional: { anggaran: '0.00', realisasi: null },
      rasioHppTerhadapPendapatan: null,
      rasioOpexTerhadapPendapatan: null,
    },
    kas: {
      proyeksiBulan: nol,
      realisasiBulan: nol.map(() => null),
      saldo: { bulan: 12, proyeksi: '0.00', realisasi: null, selisih: null },
      capex: { anggaran: '0.00', realisasi: null, rasio: null },
    },
    statusDokumen: { tahunan: 'draf', kas: Array.from({ length: 12 }, () => null) },
    ...sisa,
  };
}

/** Menggambar App pada jalur `#/<kunci>` dengan sesi, kesehatan, dan tahun 2027 tiruan. */
export function gambarLayar(
  kunci: string,
  p: ProfilSaya,
  status: api.RingkasanTahun['status'] = 'penyusunan',
  /** Daftar tahun tiruan (PB-04); bawaan satu tahun 2027 berstatus `status`. */
  daftarTahun?: api.RingkasanTahun[],
) {
  window.location.hash = `#/${kunci}`;
  vi.spyOn(api, 'ambilSaya').mockResolvedValue(p);
  vi.spyOn(api, 'ambilLonceng').mockResolvedValue({ belumDibaca: 0, butir: [] });
  // Lencana menu dan Kotak Persetujuan (US-33); uji kotak menirukannya sendiri.
  if (!vi.isMockFunction(api.ambilKotakPersetujuan)) {
    vi.spyOn(api, 'ambilKotakPersetujuan').mockResolvedValue({
      jumlahMenungguSaya: 0,
      dokumen: [],
    });
  }
  // Riwayat keputusan di rincian Kotak Persetujuan (US-34); uji riwayat menirukannya sendiri.
  if (!vi.isMockFunction(api.ambilRiwayatPersetujuan)) {
    vi.spyOn(api, 'ambilRiwayatPersetujuan').mockResolvedValue([]);
  }
  vi.spyOn(api, 'ambilKesehatan').mockResolvedValue({
    status: 'ok',
    layanan: 'hibudget-api',
    versi: '0',
    basisData: 'ok',
    waktu: new Date().toISOString(),
  });
  vi.spyOn(api, 'ambilTahunAnggaran').mockResolvedValue(
    daftarTahun
      ? { aktif: daftarTahun.find((t) => t.aktif)?.year ?? null, daftar: daftarTahun }
      : {
          aktif: 2027,
          daftar: [
            {
              id: 't-27',
              year: 2027,
              status,
              openingCash: '0.00',
              aktif: true,
              versiBerlaku: null,
            },
          ],
        },
  );
  // Tab Laba Rugi tampil lebih dulu di Anggaran Tahunan; beri laba rugi kosong bila uji tidak
  // menirukannya sendiri.
  if (!vi.isMockFunction(api.ambilLabaRugi)) {
    vi.spyOn(api, 'ambilLabaRugi').mockResolvedValue(labaRugiKosong());
  }
  if (!vi.isMockFunction(api.ambilKasTahunan)) {
    vi.spyOn(api, 'ambilKasTahunan').mockResolvedValue(kasTahunanKosong());
  }
  if (!vi.isMockFunction(api.ambilSumberData)) {
    vi.spyOn(api, 'ambilSumberData').mockResolvedValue({
      sumber: 'mcp',
      mcpTersedia: true,
      diperbarui: null,
      periodeDari: null,
      periodeSampai: null,
      berkas: null,
      oleh: null,
    });
  }
  if (!vi.isMockFunction(api.ambilDasbor)) {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborKosong());
  }
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <App />
    </QueryClientProvider>,
  );
}
