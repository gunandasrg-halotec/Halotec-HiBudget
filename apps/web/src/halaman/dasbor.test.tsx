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
      omzet: juta(130),
      omzetTahunIni: juta(70),
      omzetTahunLalu: juta(60),
      piutangAkhir: juta(280),
      piutangAwal: juta(200),
      rasioPendapatan: 0.175,
      rasioTertagih: 1 / 3,
      kategori: [
        {
          kategori: 'contracted',
          anggaran: juta(1200),
          invoice: juta(210),
          kas: juta(70),
          rasioInvoice: 0.175,
          rasioKas: 0.058,
        },
        {
          kategori: 'committed',
          anggaran: '0.00',
          invoice: null,
          kas: null,
          rasioInvoice: null,
          rasioKas: null,
        },
      ],
      kategoriTakTerpetakan: null,
    },
    ...sisa,
  });
}

describe('Dasbor — Pendapatan (US-53)', () => {
  it('menampilkan empat indikator, omzet dua komponen, dan judul periode', async () => {
    vi.spyOn(api, 'ambilDasbor').mockResolvedValue(dasborBerisi());
    gambarLayar('dasbor', profil({ peran: ['amf'] }), 'berlaku');
    expect(await screen.findByText(/Pendapatan — anggaran vs realisasi/)).toBeTruthy();
    expect(screen.getAllByText(/Tahun 2027 \(Jan–Des\)/).length).toBeGreaterThan(0);
    // 210 jt pendapatan; omzet 130 jt = 60 (tahun lalu) + 70 (tahun ini); tidak dijumlah.
    expect(screen.getByText('210 jt')).toBeTruthy();
    expect(screen.getByText('130 jt')).toBeTruthy();
    expect(screen.getByText(/Pembayaran invoice/, { selector: 'div' }).textContent).toContain(
      '60 jt',
    );
    expect(screen.getByText('280 jt')).toBeTruthy();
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
    expect(within(baris).getByText('Tidak ada anggaran pada periode ini.')).toBeTruthy();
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
    await screen.findByText(/Pendapatan — anggaran vs realisasi/);
    await userEvent.click(screen.getByRole('button', { name: 'Kwartal 2' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(2027, 'kw2'));
  });
});
