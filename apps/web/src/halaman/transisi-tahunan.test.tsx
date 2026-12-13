/**
 * Uji tombol transisi status Anggaran Tahunan (US-28, US-29, US-31, US-32, API-17, FR-14j,
 * FR-23c, K-24).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../api';
import type { RingkasanAnggaranTahunan } from '../api';
import { gambarLayar, profil } from './uji-bantu';

function dok(ubah: Partial<RingkasanAnggaranTahunan> = {}): RingkasanAnggaranTahunan {
  return {
    id: 'd-1',
    year: 2027,
    version: 1,
    status: 'draf',
    statusTampil: 'draf',
    persetujuan: { gaf: null, dir: null },
    diajukan: null,
    ditutup: null,
    catatanBukaKembali: null,
    catatanTolak: null,
    hak: { isi: true, ajukan: true, setujui: false, tutup: false, bukaKembali: false },
    cakupan: 'all',
    ...ubah,
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Ajukan untuk persetujuan (US-28)', () => {
  it('AMF mengajukan; status berubah menjadi Menunggu GAF Manajer dan tabel terkunci', async () => {
    const ambil = vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    const diajukan = dok({
      status: 'diajukan',
      statusTampil: 'menunggu_gaf',
      diajukan: '2026-12-13T02:00:00.000Z',
      hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false },
    });
    const ajukan = vi.spyOn(api, 'ajukanAnggaranTahunan').mockResolvedValue(diajukan);
    gambarLayar('tahunan', profil({ peran: ['amf'] }));

    const tombol = await screen.findByRole('button', { name: 'Ajukan untuk persetujuan' });
    ambil.mockResolvedValue(diajukan);
    await userEvent.click(tombol);
    expect(ajukan).toHaveBeenCalledWith(2027);
    expect(await screen.findByText('Diajukan ke GAF Manajer (tahap 1)')).toBeInTheDocument();
    expect(await screen.findByText(/Tabel terkunci — menunggu keputusan/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajukan untuk persetujuan' })).toBeNull();
  });

  it('tombol tidak tampil tanpa hak ajukan', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({ hak: { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false } }),
    );
    gambarLayar('tahunan', profil({ peran: ['gaf'] }));
    expect(await screen.findByText('Versi 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajukan untuk persetujuan' })).toBeNull();
  });
});

describe('Catatan penolakan (US-29, BR-07)', () => {
  it('dokumen yang ditolak menampilkan alasan penolakan sebelumnya', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({ catatanTolak: 'Biaya marketing terlalu tinggi.' }),
    );
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    expect(await screen.findByText('Catatan penolakan sebelumnya:')).toBeInTheDocument();
    expect(screen.getByText(/Biaya marketing terlalu tinggi\./)).toBeInTheDocument();
  });

  it('tanpa penolakan, catatan tidak tampil', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(dok());
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    expect(await screen.findByText('Versi 1')).toBeInTheDocument();
    expect(screen.queryByText('Catatan penolakan sebelumnya:')).toBeNull();
  });
});

describe('Tutup anggaran tahunan (US-31, FR-23c, K-24)', () => {
  const HAK_GAF = { isi: false, ajukan: false, setujui: false, tutup: true, bukaKembali: false };
  const berlaku = () =>
    dok({
      status: 'berlaku',
      statusTampil: 'berlaku',
      persetujuan: { gaf: '2026-12-13T02:00:00.000Z', dir: '2026-12-13T03:00:00.000Z' },
      hak: HAK_GAF,
    });
  const ditutup = () =>
    dok({
      status: 'ditutup',
      statusTampil: 'ditutup',
      ditutup: '2026-12-13T04:00:00.000Z',
      hak: { ...HAK_GAF, tutup: false },
    });

  it('GAF Manajer menutup dengan catatan; dokumen terkunci', async () => {
    const ambil = vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(berlaku());
    const tutup = vi.spyOn(api, 'tutupAnggaranTahunan').mockResolvedValue(ditutup());
    gambarLayar('tahunan', profil({ peran: ['gaf'] }));

    await userEvent.click(await screen.findByRole('button', { name: 'Tutup anggaran tahunan' }));
    expect(await screen.findByText('Tutup Anggaran Tahunan 2027')).toBeInTheDocument();
    expect(screen.getByText(/Hanya Direktur yang dapat membuka kembali/)).toBeInTheDocument();
    await userEvent.type(
      screen.getByLabelText('Catatan penutupan (opsional)'),
      '  Tutup buku selesai  ',
    );
    ambil.mockResolvedValue(ditutup());
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(tutup).toHaveBeenCalledWith(2027, 'Tutup buku selesai');
    expect(
      await screen.findByText('Anggaran Tahunan 2027 ditutup dan terkunci'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Ditutup dan terkunci.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tutup anggaran tahunan' })).toBeNull();
  });

  it('catatan boleh kosong', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(berlaku());
    const tutup = vi.spyOn(api, 'tutupAnggaranTahunan').mockResolvedValue(ditutup());
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }));

    await userEvent.click(await screen.findByRole('button', { name: 'Tutup anggaran tahunan' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Simpan' }));
    expect(tutup).toHaveBeenCalledWith(2027, null);
  });

  it('galat API tampil di modal', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(berlaku());
    vi.spyOn(api, 'tutupAnggaranTahunan').mockRejectedValue(
      new api.GalatApi(409, 'ERR-03', 'Anggaran Tahunan 2027 versi 1 berstatus ditutup.'),
    );
    gambarLayar('tahunan', profil({ peran: ['gaf'] }));

    await userEvent.click(await screen.findByRole('button', { name: 'Tutup anggaran tahunan' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText(/berstatus ditutup/)).toBeInTheDocument();
  });

  it('tombol tidak tampil tanpa hak tutup', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(
      dok({ status: 'berlaku', statusTampil: 'berlaku', hak: { ...HAK_GAF, tutup: false } }),
    );
    gambarLayar('tahunan', profil({ peran: ['amf'] }));
    expect(await screen.findByText('Versi 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tutup anggaran tahunan' })).toBeNull();
  });
});

describe('Buka kembali anggaran tahunan (US-32, FR-14j, K-24)', () => {
  const TANPA_HAK = { isi: false, ajukan: false, setujui: false, tutup: false, bukaKembali: false };
  const ditutup = (bukaKembali = true) =>
    dok({
      status: 'ditutup',
      statusTampil: 'ditutup',
      ditutup: '2026-12-13T04:00:00.000Z',
      hak: { ...TANPA_HAK, bukaKembali },
    });
  const dibuka = () =>
    dok({
      status: 'berlaku',
      statusTampil: 'berlaku',
      catatanBukaKembali: 'Koreksi biaya marketing Q4',
      hak: { ...TANPA_HAK, isi: true, tutup: true },
    });

  it('Direktur membuka kembali dengan alasan; status Berlaku dan alasan tampil', async () => {
    const ambil = vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(ditutup());
    const buka = vi.spyOn(api, 'bukaKembaliAnggaranTahunan').mockResolvedValue(dibuka());
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }));

    await userEvent.click(await screen.findByRole('button', { name: 'Buka kembali' }));
    expect(await screen.findByText('Buka kembali Anggaran Tahunan 2027')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Dokumen kembali berstatus Berlaku dan dapat disesuaikan Asisten Manajer Finance.',
      ),
    ).toBeInTheDocument();
    const isian = screen.getByLabelText('Alasan membuka kembali (wajib)');
    expect(isian).toHaveAttribute('placeholder', 'Tulis alasan…');
    await userEvent.type(isian, '  Koreksi biaya marketing Q4  ');
    ambil.mockResolvedValue(dibuka());
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(buka).toHaveBeenCalledWith(2027, 'Koreksi biaya marketing Q4');
    expect(await screen.findByText('Anggaran Tahunan 2027 dibuka kembali')).toBeInTheDocument();
    expect(await screen.findByText('Dibuka kembali:')).toBeInTheDocument();
    expect(screen.getByText(/Koreksi biaya marketing Q4/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buka kembali' })).toBeNull();
  });

  it('alasan kosong ditolak di klien tanpa memanggil API', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(ditutup());
    const buka = vi.spyOn(api, 'bukaKembaliAnggaranTahunan');
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }));

    await userEvent.click(await screen.findByRole('button', { name: 'Buka kembali' }));
    await userEvent.type(screen.getByLabelText('Alasan membuka kembali (wajib)'), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect((await screen.findAllByText('Alasan wajib diisi')).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Alasan membuka kembali (wajib)')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(buka).not.toHaveBeenCalled();
  });

  it('galat API tampil di modal', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(ditutup());
    vi.spyOn(api, 'bukaKembaliAnggaranTahunan').mockRejectedValue(
      new api.GalatApi(409, 'ERR-03', 'Anggaran Tahunan 2027 versi 1 berstatus berlaku.'),
    );
    gambarLayar('tahunan', profil({ peran: ['dir'], super: true }));

    await userEvent.click(await screen.findByRole('button', { name: 'Buka kembali' }));
    await userEvent.type(screen.getByLabelText('Alasan membuka kembali (wajib)'), 'Koreksi');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText(/berstatus berlaku/)).toBeInTheDocument();
  });

  it('tombol tidak tampil tanpa hak buka kembali (GAF Manajer)', async () => {
    vi.spyOn(api, 'ambilAnggaranTahunan').mockResolvedValue(ditutup(false));
    gambarLayar('tahunan', profil({ peran: ['gaf'] }));
    expect(await screen.findByText('Ditutup dan terkunci.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buka kembali' })).toBeNull();
  });
});
