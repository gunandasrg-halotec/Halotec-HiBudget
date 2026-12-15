/**
 * Uji pembaruan sesi otomatis pada pemanggil API (SRS-S02).
 * Cookie akses berumur 15 menit; tanpa pembaruan, setiap aksi setelahnya gagal
 * dengan "Belum masuk." walau kepala halaman masih menampilkan pengguna.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GalatApi, ambilDaftarPengguna, tambahPengguna, masuk, padaSesiBerakhir } from './api';

function json(badan: unknown, status = 200): Response {
  return new Response(JSON.stringify(badan), { status });
}

const belumMasuk = () => json({ kode: 'ERR-01', pesan: 'Belum masuk.' }, 401);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('panggil — pembaruan sesi otomatis', () => {
  it('memperbarui sesi lalu mengulang permintaan yang ditolak 401', async () => {
    let segar = false;
    const fetchPalsu = vi.spyOn(globalThis, 'fetch').mockImplementation(async (masukan) => {
      const url = String(masukan);
      if (url.endsWith('/auth/refresh')) {
        segar = true;
        return json({ id: 'a' });
      }
      return segar ? json({ id: 'u-1' }) : belumMasuk();
    });

    const hasil = await tambahPengguna({
      nama: 'Riza Rizky Pratama',
      email: 'riza@halotec-indonesia.com',
      peran: ['amf'],
      cakupan: 'all',
    });

    expect(hasil).toEqual({ id: 'u-1' });
    const jalur = fetchPalsu.mock.calls.map(([u]) => String(u).replace(/^.*\/api\/v1/, ''));
    expect(jalur).toEqual(['/users', '/auth/refresh', '/users']);
    // Badan permintaan dikirim ulang utuh.
    expect(fetchPalsu.mock.calls[2]?.[1]?.body).toBe(fetchPalsu.mock.calls[0]?.[1]?.body);
  });

  it('permintaan bersamaan berbagi satu pembaruan (token penyegar sekali pakai)', async () => {
    let segar = false;
    let jumlahPembaruan = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (masukan) => {
      const url = String(masukan);
      if (url.endsWith('/auth/refresh')) {
        jumlahPembaruan += 1;
        await new Promise((r) => setTimeout(r, 5));
        segar = true;
        return json({});
      }
      return segar ? json([]) : belumMasuk();
    });

    await Promise.all([ambilDaftarPengguna(), ambilDaftarPengguna(), ambilDaftarPengguna()]);
    expect(jumlahPembaruan).toBe(1);
  });

  it('memberi tahu pendengar dan meneruskan galat bila pembaruan gagal', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => belumMasuk());
    const pendengar = vi.fn();
    const lepas = padaSesiBerakhir(pendengar);

    await expect(ambilDaftarPengguna()).rejects.toMatchObject({ status: 401 });
    expect(pendengar).toHaveBeenCalledOnce();
    lepas();
  });

  it('tidak memperbarui sesi untuk titik akhir auth', async () => {
    const fetchPalsu = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        json({ kode: 'ERR-02', pesan: 'Surel atau kata sandi salah.' }, 401),
      );

    await expect(masuk('a@b.c', 'x')).rejects.toBeInstanceOf(GalatApi);
    expect(fetchPalsu).toHaveBeenCalledOnce();
  });
});
