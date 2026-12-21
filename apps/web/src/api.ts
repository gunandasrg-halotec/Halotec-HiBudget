import type { KodeCakupan, KodePeran, KodeStatusPengguna } from '@hibudget/shared';

/** Alamat dasar API; dapat diatur lewat VITE_API_BASE_URL. */
export const ALAMAT_API = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

export interface StatusKesehatan {
  status: string;
  layanan: string;
  versi: string;
  basisData: string;
  waktu: string;
}

/** Profil dari `GET /me` (API-03). */
export interface ProfilSaya {
  id: string;
  email: string;
  nama: string;
  peran: string[];
  cakupan: 'all' | 'medan' | 'jakarta';
  super: boolean;
}

export class GalatApi extends Error {
  constructor(
    readonly status: number,
    readonly kode: string | null,
    pesan: string,
  ) {
    super(pesan);
    this.name = 'GalatApi';
  }
}

/** Jalur yang tidak boleh memicu pembaruan sesi otomatis (mencegah putaran). */
function jalurAuth(jalur: string): boolean {
  return jalur.startsWith('/auth/');
}

/** Satu pembaruan sesi yang sedang berjalan, dipakai bersama semua permintaan. */
let pembaruanBerjalan: Promise<boolean> | null = null;

/** Pendengar yang diberi tahu saat sesi tidak dapat diperbarui lagi. */
const pendengarSesiBerakhir = new Set<() => void>();

/** Mendaftarkan pendengar sesi berakhir; mengembalikan fungsi pelepas. */
export function padaSesiBerakhir(pendengar: () => void): () => void {
  pendengarSesiBerakhir.add(pendengar);
  return () => pendengarSesiBerakhir.delete(pendengar);
}

/**
 * Memperbarui sesi lewat `POST /auth/refresh` (SRS-S02). Token penyegar diputar
 * server dan sekali pakai, jadi permintaan yang bersamaan menunggu satu pembaruan
 * yang sama agar tidak saling mencabut.
 */
function perbaruiSesiBersama(): Promise<boolean> {
  pembaruanBerjalan ??= fetch(`${ALAMAT_API}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      pembaruanBerjalan = null;
    });
  return pembaruanBerjalan;
}

async function bacaGalat(res: Response): Promise<GalatApi> {
  let kode: string | null = null;
  let pesan = `API menjawab ${res.status}`;
  try {
    const badan = (await res.json()) as { kode?: string; pesan?: string; message?: string };
    kode = badan.kode ?? null;
    pesan = badan.pesan ?? badan.message ?? pesan;
  } catch {
    // Jawaban tanpa JSON — pesan baku dipakai.
  }
  return new GalatApi(res.status, kode, pesan);
}

/**
 * Pemanggil API tunggal. Seluruh permintaan membawa cookie sesi (`credentials: 'include'`);
 * token tidak pernah disentuh JavaScript karena cookienya `httpOnly` (SRS-S02).
 *
 * Cookie akses hanya berumur 15 menit. Bila API menjawab 401, sesi diperbarui sekali
 * lalu permintaan diulang; bila pembaruan gagal, pendengar sesi berakhir diberi tahu
 * agar pengguna diarahkan ke layar Masuk.
 */
async function panggil<T>(jalur: string, pilihan: RequestInit = {}): Promise<T> {
  const kirim = () =>
    fetch(`${ALAMAT_API}${jalur}`, {
      credentials: 'include',
      headers: pilihan.body ? { 'content-type': 'application/json' } : undefined,
      ...pilihan,
    });

  let res = await kirim();

  if (res.status === 401 && !jalurAuth(jalur)) {
    if (await perbaruiSesiBersama()) {
      res = await kirim();
    } else {
      pendengarSesiBerakhir.forEach((pendengar) => pendengar());
    }
  }

  if (!res.ok) throw await bacaGalat(res);

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function ambilKesehatan(): Promise<StatusKesehatan> {
  return panggil<StatusKesehatan>('/health');
}

/** API-01 — masuk; cookie sesi ditetapkan server. */
export function masuk(email: string, kataSandi: string): Promise<ProfilSaya> {
  return panggil<ProfilSaya>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, kataSandi }),
  });
}

/** API-02 — keluar. */
export function keluar(): Promise<{ keluar: true }> {
  return panggil<{ keluar: true }>('/auth/logout', { method: 'POST' });
}

/** API-02 — memperbarui sesi yang hampir berakhir. */
export function perbaruiSesi(): Promise<ProfilSaya> {
  return panggil<ProfilSaya>('/auth/refresh', { method: 'POST' });
}

/** API-03 — profil pengguna yang sedang masuk. */
export function ambilSaya(): Promise<ProfilSaya> {
  return panggil<ProfilSaya>('/me');
}

/** Keadaan satu tautan undangan (US-07, SRS-S09). */
export type KeadaanUndangan =
  | { sah: true; nama: string; email: string; tujuan: 'undangan' | 'setel_ulang' }
  | { sah: false; sebab: 'tidak-dikenal' | 'kedaluwarsa' | 'sudah-dipakai' | 'dibatalkan' };

/** Memeriksa tautan undangan sebelum layar aktivasi digambar. */
export function periksaUndangan(token: string): Promise<KeadaanUndangan> {
  return panggil<KeadaanUndangan>(`/auth/invitation/${encodeURIComponent(token)}`);
}

/** Menetapkan kata sandi lewat tautan undangan. */
export function aktifkanAkun(
  token: string,
  kataSandi: string,
): Promise<{ aktif: true; email: string }> {
  return panggil<{ aktif: true; email: string }>('/auth/activate', {
    method: 'POST',
    body: JSON.stringify({ token, kataSandi }),
  });
}

/** Mengirim (atau mengirim ulang) undangan aktivasi — hanya Admin. */
export function kirimUndangan(
  penggunaId: string,
): Promise<{ kedaluwarsa: string; tautan?: string }> {
  return panggil(`/users/${penggunaId}/invite`, { method: 'POST' });
}

/** US-08 — meminta tautan setel ulang; jawabannya selalu sama. */
export function lupaKataSandi(email: string): Promise<{ pesan: string }> {
  return panggil<{ pesan: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

/** US-08 — menetapkan kata sandi baru lewat tautan setel ulang. */
export function setelUlangKataSandi(
  token: string,
  kataSandi: string,
): Promise<{ aktif: true; email: string }> {
  return panggil<{ aktif: true; email: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, kataSandi }),
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-09 — administrasi pengguna (API-04, FR-44b).
// ───────────────────────────────────────────────────────────────────────────────

export interface RingkasanPengguna {
  id: string;
  nama: string;
  email: string;
  peran: KodePeran[];
  cakupan: KodeCakupan;
  status: KodeStatusPengguna;
  terakhirMasuk: string | null;
  undanganMenunggu: boolean;
}

export interface DaftarPengguna {
  pengguna: RingkasanPengguna[];
  peranTanpaPenggunaAktif: KodePeran[];
}

export interface HasilTambahPengguna {
  pengguna: RingkasanPengguna;
  undangan: { kedaluwarsa: string; tautan?: string };
}

/** API-04 `GET /users`. */
export function ambilDaftarPengguna(): Promise<DaftarPengguna> {
  return panggil<DaftarPengguna>('/users');
}

/** API-04 `POST /users` — menambah pengguna; tautan undangan dikirim server (FR-44d). */
export function tambahPengguna(badan: {
  nama: string;
  email: string;
  peran: KodePeran[];
  cakupan: KodeCakupan;
}): Promise<HasilTambahPengguna> {
  return panggil<HasilTambahPengguna>('/users', {
    method: 'POST',
    body: JSON.stringify(badan),
  });
}

/** API-04 `PATCH /users/:id/roles`. */
export function ubahPeranPengguna(id: string, peran: KodePeran[]): Promise<RingkasanPengguna> {
  return panggil<RingkasanPengguna>(`/users/${id}/roles`, {
    method: 'PATCH',
    body: JSON.stringify({ peran }),
  });
}

/** API-04 `PATCH /users/:id/scope` (K-30). */
export function ubahCakupanPengguna(id: string, cakupan: KodeCakupan): Promise<RingkasanPengguna> {
  return panggil<RingkasanPengguna>(`/users/${id}/scope`, {
    method: 'PATCH',
    body: JSON.stringify({ cakupan }),
  });
}

/** API-04 `PATCH /users/:id/status`. */
export function ubahStatusPengguna(
  id: string,
  status: 'aktif' | 'nonaktif',
): Promise<RingkasanPengguna> {
  return panggil<RingkasanPengguna>(`/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

/** Mengirim tautan setel ulang kata sandi dari layar Pengguna & Peran (FR-44d). */
export function kirimSetelUlang(id: string): Promise<{ kedaluwarsa: string; tautan?: string }> {
  return panggil(`/users/${id}/reset-password`, { method: 'POST' });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-12 — log audit (API-36, FR-45).
// ───────────────────────────────────────────────────────────────────────────────

export interface PelakuLog {
  id: string | null;
  nama: string | null;
  peran: string | null;
}

export interface BarisLog {
  id: string;
  waktu: string;
  pelaku: PelakuLog | null;
  aksi: string;
  entitas: string;
  entitasId: string | null;
  ringkasan: string;
}

export interface HalamanLog {
  baris: BarisLog[];
  berikutnya: string | null;
}

/** API-36 `GET /audit` — log audit dari yang terbaru. */
export function ambilLogAudit(
  pilihan: { cursor?: string; limit?: number } = {},
): Promise<HalamanLog> {
  const kueri = new URLSearchParams();
  if (pilihan.cursor) kueri.set('cursor', pilihan.cursor);
  if (pilihan.limit) kueri.set('limit', String(pilihan.limit));
  const sisa = kueri.toString();
  return panggil<HalamanLog>(`/audit${sisa ? `?${sisa}` : ''}`);
}

// ───────────────────────────────────────────────────────────────────────────────
// US-13 — tahun anggaran (API-05, FR-01).
// ───────────────────────────────────────────────────────────────────────────────

export interface RingkasanTahun {
  id: string;
  year: number;
  status: 'penyusunan' | 'diajukan' | 'berlaku' | 'ditutup';
  /** String desimal (SRS §7). */
  openingCash: string;
  aktif: boolean;
  versiBerlaku: number | null;
}

export interface DaftarTahun {
  aktif: number | null;
  daftar: RingkasanTahun[];
}

export function ambilTahunAnggaran(): Promise<DaftarTahun> {
  return panggil<DaftarTahun>('/fiscal-years');
}

export function buatTahunAnggaran(year: number, openingCash: string): Promise<RingkasanTahun> {
  return panggil<RingkasanTahun>('/fiscal-years', {
    method: 'POST',
    body: JSON.stringify({ year, openingCash }),
  });
}

export function ubahSaldoKasAwal(year: number, openingCash: string): Promise<RingkasanTahun> {
  return panggil<RingkasanTahun>(`/fiscal-years/${year}`, {
    method: 'PATCH',
    body: JSON.stringify({ openingCash }),
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-14 — daftar akun (API-06, FR-02, FR-05a).
// ───────────────────────────────────────────────────────────────────────────────

export interface RingkasanAkun {
  id: string;
  code: string;
  name: string;
  type: 'revenue' | 'cogs' | 'opex' | 'other_income' | 'other_expense';
  kelompok: { code: string; name: string } | null;
  location: 'medan' | 'jakarta' | 'bersama';
  isActive: boolean;
  belumDianggarkan: boolean;
}

export interface DaftarAkun {
  sinkronTerakhir: string | null;
  akun: RingkasanAkun[];
}

export function ambilAkun(
  saringan: { section?: string; unbudgeted?: boolean } = {},
): Promise<DaftarAkun> {
  const q = new URLSearchParams();
  if (saringan.section) q.set('section', saringan.section);
  if (saringan.unbudgeted !== undefined) q.set('unbudgeted', String(saringan.unbudgeted));
  const s = q.toString();
  return panggil<DaftarAkun>(`/accounts${s ? `?${s}` : ''}`);
}

/** Hasil impor Daftar Akun dari berkas ekspor Jurnal (pratinjau atau sesudah diterapkan). */
export interface HasilImporCoa {
  diterapkan: boolean;
  jumlahAkun: number;
  jumlahKelompok: number;
  kelompokBaru: number;
  akunBaru: {
    kode: string;
    nama: string;
    jenis: RingkasanAkun['type'];
    kelompok: boolean;
    lokasi: RingkasanAkun['location'];
  }[];
  akunBerubah: { kode: string; namaLama: string; namaBaru: string; perubahan: string[] }[];
  akunTetap: number;
  tidakDiBerkas: { kode: string; nama: string }[];
  galat: string[];
}

/** `POST /accounts/import` — `terapkan: false` hanya memeriksa dan menampilkan pratinjau. */
export function imporCoa(isiBase64: string, terapkan: boolean): Promise<HasilImporCoa> {
  return panggil<HasilImporCoa>('/accounts/import', {
    method: 'POST',
    body: JSON.stringify({ isi: isiBase64, terapkan }),
  });
}

export function ubahLokasiAkun(
  id: string,
  location: RingkasanAkun['location'],
): Promise<RingkasanAkun> {
  return panggil<RingkasanAkun>(`/accounts/${id}/location`, {
    method: 'PATCH',
    body: JSON.stringify({ location }),
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-15 — master proyek (API-07, FR-03, FR-04).
// ───────────────────────────────────────────────────────────────────────────────

export type KategoriPendapatan = 'carry_over' | 'contracted' | 'committed' | 'leads';

/** US-92 — HPP proyek satu akun HPP (ENT-09a). */
export interface HppAkunProyek {
  accountId: string;
  code: string;
  name: string;
  bulan: string[];
  total: string;
}

/** US-95 / RUL-36 — margin rencana. */
export interface MarginProyek {
  margin: string;
  persen: number | null;
  hppBelumDiisi: boolean;
}

/** US-99 / RUL-38 — margin realisasi dari transaksi Jurnal bertag kode proyek. */
export interface MarginRealisasi {
  adaTransaksi: boolean;
  invoiceTanpaPpn: string;
  hppRealisasi: string;
  biaya: string;
  margin: string | null;
  persen: number | null;
}

export interface RingkasanProyek {
  id: string;
  /** US-97 — kode proyek `#Client_Jenis_Nama_Tahun`, juga tag transaksi di Jurnal (K-59). */
  code: string;
  name: string;
  client: string | null;
  projectType: string | null;
  startYear: number;
  jurnalProductName: string | null;
  akun: { id: string; code: string; name: string };
  category: KategoriPendapatan;
  /** US-16 — nilai anggaran proyek Januari–Desember (ENT-09, string desimal). */
  bulan: string[];
  nilai: string;
  /** US-92 — HPP proyek per akun HPP (kosong bila belum diisi). */
  hpp: HppAkunProyek[];
  hppBulan: string[];
  hppTotal: string;
  margin: MarginProyek;
  realisasi: MarginRealisasi;
}

export interface RingkasanKategori {
  category: KategoriPendapatan;
  jumlahProyek: number;
  nilaiProyek: string;
  /** US-95 — jumlah HPP proyek dan margin rencana kategori. */
  hppProyek: string;
  margin: MarginProyek;
  realisasi: MarginRealisasi;
}

/** US-88 A — pencapaian nilai proyek bertingkat terhadap Target Penjualan. */
export interface TingkatPencapaian {
  kode: 'a' | 'b' | 'c';
  label: string;
  utama: boolean;
  potensi: boolean;
  jumlah: string;
  /** Rasio (0,72 = 72%); `null` bila target kosong atau nol ("—"). */
  persen: number | null;
  sisa: string | null;
}

export interface Pencapaian {
  target: string | null;
  tingkat: TingkatPencapaian[];
}

export interface DaftarProyek {
  tahun: number | null;
  /** US-88 — Target Penjualan tahun itu (tanpa PPN); `null` = belum diisi. */
  target?: string | null;
  pencapaian?: Pencapaian;
  proyek: RingkasanProyek[];
  ringkasan: RingkasanKategori[];
}

/** US-16 — nilai anggaran proyek per bulan (FR-04a). */
export function isiNilaiProyek(
  id: string,
  year: number,
  bulan: string[],
): Promise<RingkasanProyek> {
  return panggil<RingkasanProyek>(`/projects/${id}/budget`, {
    method: 'PATCH',
    body: JSON.stringify({ year, bulan }),
  });
}

/** US-92 / API-48 — HPP proyek per akun HPP × bulan (menimpa seluruh HPP proyek itu). */
export function isiHppProyek(
  id: string,
  year: number,
  baris: { accountId: string; bulan: string[] }[],
): Promise<RingkasanProyek> {
  return panggil<RingkasanProyek>(`/projects/${id}/cost`, {
    method: 'PATCH',
    body: JSON.stringify({ year, baris }),
  });
}

export function ambilProyek(year?: number): Promise<DaftarProyek> {
  return panggil<DaftarProyek>(`/projects${year ? `?year=${year}` : ''}`);
}

/** US-97 — pemetaan jenis proyek → akun penjualan. */
export interface PetaJenisProyek {
  jenis: { jenis: string; akun: { id: string; code: string; name: string } | null }[];
}

export function ambilJenisProyek(): Promise<PetaJenisProyek> {
  return panggil<PetaJenisProyek>('/projects/types');
}

export function petakanJenisProyek(
  jenis: string,
  revenueAccountId: string | null,
): Promise<PetaJenisProyek> {
  return panggil<PetaJenisProyek>(`/projects/types/${encodeURIComponent(jenis)}`, {
    method: 'PUT',
    body: JSON.stringify({ revenueAccountId }),
  });
}

export function tambahProyek(badan: {
  year: number;
  /** US-97 — bagian kode proyek. */
  client: string;
  projectType: string;
  tahun?: number;
  name: string;
  category: KategoriPendapatan;
  revenueAccountId: string;
  jurnalProductName: string;
  /** US-89 — nilai proyek per bulan (opsional; kosong = 0). */
  bulan?: string[];
  /** US-93 — HPP proyek awal per akun HPP (opsional). */
  hpp?: { accountId: string; bulan: string[] }[];
}): Promise<RingkasanProyek> {
  return panggil<RingkasanProyek>('/projects', { method: 'POST', body: JSON.stringify(badan) });
}

export function ubahKategoriProyek(
  id: string,
  year: number,
  category: KategoriPendapatan,
): Promise<RingkasanProyek> {
  return panggil<RingkasanProyek>(`/projects/${id}/category`, {
    method: 'PATCH',
    body: JSON.stringify({ year, category }),
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-18 — aturan waktu kas (API-09, API-10, FR-17a, FR-18).
// ───────────────────────────────────────────────────────────────────────────────

export type WaktuKas =
  | 'ini_w1'
  | 'ini_w2'
  | 'ini_w3'
  | 'ini_w4'
  | 'ini_rata'
  | 'nxt_w1'
  | 'nxt_w2'
  | 'nxt_w3'
  | 'nxt_w4'
  | 'nxt_rata'
  | 'nonkas';

export interface AkunRingkas {
  id: string;
  code: string;
  name: string;
}

export interface RingkasanAturan {
  id: string;
  label: string;
  timing: WaktuKas;
  isCapex: boolean;
  sort: number;
  akun: AkunRingkas[];
}

export interface DaftarAturan {
  aturan: RingkasanAturan[];
  belumTercakup: AkunRingkas[];
  ganda: (AkunRingkas & { aturan: string[] })[];
}

export interface AturanTagihTahun {
  tahun: number | null;
  aturan: { category: KategoriPendapatan; timing: WaktuKas }[];
}

export function ambilAturanKas(): Promise<DaftarAturan> {
  return panggil<DaftarAturan>('/cash-rules');
}

export function tambahAturanKas(badan: {
  label: string;
  timing: WaktuKas;
  accountIds: string[];
}): Promise<RingkasanAturan> {
  return panggil<RingkasanAturan>('/cash-rules', { method: 'POST', body: JSON.stringify(badan) });
}

export function ubahAturanKas(
  id: string,
  badan: { label?: string; timing?: WaktuKas; accountIds?: string[] },
): Promise<RingkasanAturan> {
  return panggil<RingkasanAturan>(`/cash-rules/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(badan),
  });
}

export function hapusAturanKas(id: string): Promise<{ akunTerdampak: number }> {
  return panggil<{ akunTerdampak: number }>(`/cash-rules/${id}`, { method: 'DELETE' });
}

export function ambilAturanTagih(): Promise<AturanTagihTahun> {
  return panggil<AturanTagihTahun>('/revenue-collection-rules');
}

export function ubahAturanTagih(
  year: number,
  category: KategoriPendapatan,
  timing: WaktuKas,
): Promise<AturanTagihTahun> {
  return panggil<AturanTagihTahun>('/revenue-collection-rules', {
    method: 'PATCH',
    body: JSON.stringify({ year, category, timing }),
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-19 — dokumen anggaran tahunan (API-11, FR-14j).
// ───────────────────────────────────────────────────────────────────────────────

export interface RingkasanAnggaranTahunan {
  id: string;
  year: number;
  version: number;
  status: 'draf' | 'diajukan' | 'berlaku' | 'ditutup';
  statusTampil: 'draf' | 'menunggu_gaf' | 'menunggu_dir' | 'berlaku' | 'ditutup';
  persetujuan: { gaf: string | null; dir: string | null };
  diajukan: string | null;
  ditutup: string | null;
  catatanBukaKembali: string | null;
  /** Alasan penolakan terakhir selama dokumen kembali draf (US-29, BR-07). */
  catatanTolak: string | null;
  /** US-85 — Target Penjualan tahun itu (tanpa PPN); `null` = belum diisi. */
  targetPenjualan?: string | null;
  hak: {
    isi: boolean;
    isiTarget?: boolean;
    ajukan: boolean;
    setujui: boolean;
    tutup: boolean;
    bukaKembali: boolean;
  };
  cakupan: 'all' | 'medan' | 'jakarta';
}

/** US-85 — mengisi (atau mengosongkan dengan `null`) Target Penjualan; hanya Direktur. */
export function ubahTargetPenjualan(
  year: number,
  nilai: string | null,
): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}/sales-target`, {
    method: 'PUT',
    body: JSON.stringify({ nilai }),
  });
}

export function ambilAnggaranTahunan(year: number): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}`);
}

/** API-08 — item aset CAPEX (US-17). Nilai uang berupa string desimal (SRS §7). */
export interface RingkasanItemCapex {
  id: string;
  code: string;
  name: string;
  category: string;
  bulan: string[];
  total: string;
}

export interface DaftarItemCapex {
  tahun: number | null;
  dokumen: { id: string; version: number; status: string } | null;
  item: RingkasanItemCapex[];
  total: string;
}

export function ambilItemCapex(year?: number): Promise<DaftarItemCapex> {
  return panggil<DaftarItemCapex>(`/capex-items${year ? `?year=${year}` : ''}`);
}

export function tambahItemCapex(badan: {
  year: number;
  name: string;
  category: string;
  month: number;
  amount: string;
}): Promise<RingkasanItemCapex> {
  return panggil<RingkasanItemCapex>('/capex-items', {
    method: 'POST',
    body: JSON.stringify(badan),
  });
}

export function ubahItemCapex(
  id: string,
  badan: { name?: string; category?: string },
): Promise<RingkasanItemCapex> {
  return panggil<RingkasanItemCapex>(`/capex-items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(badan),
  });
}

export function hapusItemCapex(id: string, year: number): Promise<void> {
  return panggil<void>(`/capex-items/${id}?year=${year}`, { method: 'DELETE' });
}

/** API-12 — satu baris tab anggaran tahunan (akun × kategori), nilai string desimal. */
export interface BarisTab {
  accountId: string;
  code: string;
  name: string;
  type: string;
  location: 'medan' | 'jakarta' | 'bersama';
  kelompok: { code: string; name: string } | null;
  /** Akun induk untuk pengelompokan tab biaya (US-21). */
  induk: { code: string; name: string };
  category: KategoriPendapatan | null;
  /** Nilai efektif; untuk akun HPP = HPP umum + `bulanProyek` (US-92). */
  bulan: string[];
  total: string;
  /** US-92 — bagian `bulan` yang berasal dari proyeksi HPP proyek (hanya-baca). */
  bulanProyek: string[];
  bolehSunting: boolean;
}

export interface TabAnggaran {
  tahun: number;
  dokumen: { id: string; version: number; status: string };
  tab: 'pendapatan' | 'hpp' | 'opex' | 'lain';
  baris: BarisTab[];
}

export interface PerubahanSel {
  accountId: string;
  category?: KategoriPendapatan | null;
  month: number;
  amount: string;
}

export function ambilBarisAnggaran(year: number, tab: TabAnggaran['tab']): Promise<TabAnggaran> {
  return panggil<TabAnggaran>(`/annual/${year}/lines?tab=${tab}`);
}

export function ubahBarisAnggaran(
  year: number,
  perubahan: PerubahanSel[],
): Promise<{ diubah: number }> {
  return panggil<{ diubah: number }>(`/annual/${year}/lines`, {
    method: 'PATCH',
    body: JSON.stringify({ perubahan }),
  });
}

export function tambahAkunAnggaran(year: number, accountId: string): Promise<BarisTab[]> {
  return panggil<BarisTab[]>(`/annual/${year}/lines/add-account`, {
    method: 'POST',
    body: JSON.stringify({ accountId }),
  });
}

/** US-22 — mengubah nilai CAPEX per item aset × bulan (rupiah penuh, string desimal). */
export function ubahNilaiCapex(
  year: number,
  perubahan: { capexItemId: string; month: number; amount: string }[],
): Promise<unknown> {
  return panggil<unknown>(`/annual/${year}/capex`, {
    method: 'PATCH',
    body: JSON.stringify({ perubahan }),
  });
}

/** API-15 — laba rugi hasil hitung (US-23, RUL-01…RUL-03); nilai string desimal. */
export interface DeretLabaRugi {
  bulan: string[];
  total: string;
}

export interface AkunLabaRugi extends DeretLabaRugi {
  code: string;
  name: string;
}

export interface KelompokLabaRugi extends AkunLabaRugi {
  akun: AkunLabaRugi[];
}

export interface LabaRugi {
  tahun: number;
  dokumen: { id: string; version: number; status: string };
  pendapatan: { akun: AkunLabaRugi[]; total: DeretLabaRugi };
  hpp: { kelompok: KelompokLabaRugi[]; total: DeretLabaRugi };
  opex: { kelompok: KelompokLabaRugi[]; total: DeretLabaRugi };
  lain: {
    kelompok: KelompokLabaRugi[];
    pendapatanLain: DeretLabaRugi;
    bebanLain: DeretLabaRugi;
  };
  labaKotor: DeretLabaRugi;
  labaOperasional: DeretLabaRugi;
  labaSebelumPajak: DeretLabaRugi;
  capex: DeretLabaRugi;
}

export function ambilLabaRugi(year: number): Promise<LabaRugi> {
  return panggil<LabaRugi>(`/annual/${year}/income-statement`);
}

// ───────────────────────────────────────────────────────────────────────────────
// Sprint 4 — transisi status anggaran tahunan (API-17, FR-14j, FR-24…FR-27).
// ───────────────────────────────────────────────────────────────────────────────

/** US-28 — mengajukan anggaran tahunan untuk persetujuan berjenjang. */
export function ajukanAnggaranTahunan(year: number): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}/submit`, { method: 'POST' });
}

/** US-31 — menutup anggaran tahunan berlaku; catatan penutupan opsional (FR-23c, K-24). */
export function tutupAnggaranTahunan(
  year: number,
  catatan: string | null,
): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}/close`, {
    method: 'POST',
    body: JSON.stringify({ catatan }),
  });
}

/** US-32 — membuka kembali anggaran tahunan ditutup; khusus Direktur, alasan wajib (K-24). */
export function bukaKembaliAnggaranTahunan(
  year: number,
  alasan: string,
): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}/reopen`, {
    method: 'POST',
    body: JSON.stringify({ alasan }),
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-62 — lonceng notifikasi dalam aplikasi (API-37, FR-28).
// ───────────────────────────────────────────────────────────────────────────────

export interface ButirLonceng {
  id: string;
  peristiwa: 'diajukan' | 'disetujui' | 'ditolak' | 'ditutup' | 'dibuka' | 'pengingat';
  docType: string;
  docId: string;
  perihal: string;
  /** Jalur layar tanpa `#/`, mis. `setuju`. */
  tautan: string;
  dibuat: string;
  dibaca: string | null;
}

export interface DaftarLonceng {
  belumDibaca: number;
  butir: ButirLonceng[];
}

/** API-37 `GET /notifications` — lonceng milik pengguna yang sedang masuk. */
export function ambilLonceng(): Promise<DaftarLonceng> {
  return panggil<DaftarLonceng>('/notifications');
}

/** API-37 `POST /notifications/:id/read`. */
export function tandaiLoncengDibaca(id: string): Promise<ButirLonceng> {
  return panggil<ButirLonceng>(`/notifications/${id}/read`, { method: 'POST' });
}

/** `POST /notifications/read-all`. */
export function tandaiSemuaLoncengDibaca(): Promise<{ ditandai: number }> {
  return panggil<{ ditandai: number }>('/notifications/read-all', { method: 'POST' });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-33 — Kotak Persetujuan (FR-24…FR-27, BR-07, SRS-S08).
// ───────────────────────────────────────────────────────────────────────────────

import type { ButirKotakPersetujuan, KotakPersetujuan } from '@hibudget/shared';
export type { ButirKotakPersetujuan, KotakPersetujuan };

/** `GET /approvals/inbox` — dokumen di Kotak Persetujuan dan jumlah yang menunggu saya. */
export function ambilKotakPersetujuan(): Promise<KotakPersetujuan> {
  return panggil<KotakPersetujuan>('/approvals/inbox');
}

/** API-17 `POST /annual/:year/approve` — memutuskan tahap yang sedang berjalan (US-29). */
export function setujuiAnggaranTahunan(year: number): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}/approve`, { method: 'POST' });
}

/** API-17 `POST /annual/:year/reject` — alasan wajib (BR-07). */
export function tolakAnggaranTahunan(
  year: number,
  alasan: string,
): Promise<RingkasanAnggaranTahunan> {
  return panggil<RingkasanAnggaranTahunan>(`/annual/${year}/reject`, {
    method: 'POST',
    body: JSON.stringify({ alasan }),
  });
}

/** Ringkasan API-22 `GET /cash/:year/:month` (US-30). */
export interface RingkasanAnggaranKas {
  id: string;
  year: number;
  month: number;
  status: 'draf' | 'diajukan' | 'disetujui' | 'ditutup';
  statusTampil: string;
  persetujuan: { gaf: string | null; dir: string | null };
  diajukan: string | null;
  catatanTolak: string | null;
  /** Alasan pembukaan kembali terakhir (ENT-20 `reopened_reason`, US-32). */
  catatanBukaKembali?: string | null;
  hak: { ajukan: boolean; setujui: boolean; tutup: boolean; bukaKembali: boolean };
}

/** API-25 `POST /cash/:year/:month/approve` — mengisi kursi penyetuju (K-12). */
export function setujuiAnggaranKas(year: number, month: number): Promise<RingkasanAnggaranKas> {
  return panggil<RingkasanAnggaranKas>(`/cash/${year}/${month}/approve`, { method: 'POST' });
}

/** API-25 `POST /cash/:year/:month/reject` — alasan wajib (BR-07). */
export function tolakAnggaranKas(
  year: number,
  month: number,
  alasan: string,
): Promise<RingkasanAnggaranKas> {
  return panggil<RingkasanAnggaranKas>(`/cash/${year}/${month}/reject`, {
    method: 'POST',
    body: JSON.stringify({ alasan }),
  });
}

// US-42 — dokumen anggaran kas per bulan dengan baris, nilai per minggu, dan saldo berantai (API-22).

export interface BarisKasBulanan {
  id: string;
  jenis: 'penerimaan' | 'pengeluaran';
  sumber: SumberKas;
  label: string;
  keterangan: string | null;
  akun: string | null;
  /** Empat nilai minggu (string desimal rupiah). */
  minggu: string[];
  total: string;
  dariKasTahunan: string | null;
  selisih: string | null;
  diLuarAnggaran: boolean;
  dapatDihapus: boolean;
}

export interface SaldoMinggu {
  awal: string;
  penerimaan: string;
  tersedia: string;
  pengeluaran: string;
  akhir: string;
}

export interface RincianAnggaranKas extends RingkasanAnggaranKas {
  bolehSunting: boolean;
  saldoAwalBulan: string;
  saldoAkhirBulan: string;
  minggu: SaldoMinggu[];
  totalPenerimaan: string;
  totalPengeluaran: string;
  totalDiLuarAnggaran: string;
  penerimaan: BarisKasBulanan[];
  pengeluaran: BarisKasBulanan[];
}

/** API-22 `GET /cash/:year/:month` — 404 bila dokumen bulan itu belum dibuat. */
export function ambilAnggaranKas(year: number, month: number): Promise<RincianAnggaranKas> {
  return panggil<RincianAnggaranKas>(`/cash/${year}/${month}`);
}

/** US-42 `POST /cash/:year/:month` — membuat dokumen draf bulan itu. */
export function buatAnggaranKas(year: number, month: number): Promise<RincianAnggaranKas> {
  return panggil<RincianAnggaranKas>(`/cash/${year}/${month}`, { method: 'POST' });
}

/**
 * API-23 `POST /cash/:year/:month/generate` — membangkitkan baris turunan dari kas tahunan
 * (US-43, RUL-14); membuat dokumen bila belum ada. Hanya dokumen draf.
 */
export function bangkitkanAnggaranKas(year: number, month: number): Promise<RincianAnggaranKas> {
  return panggil<RincianAnggaranKas>(`/cash/${year}/${month}/generate`, { method: 'POST' });
}

/** API-24 `PATCH /cash/:year/:month/lines` — nilai per minggu (US-44). */
export function ubahNilaiKas(
  year: number,
  month: number,
  perubahan: { lineId: string; week: number; amount: string }[],
): Promise<RincianAnggaranKas> {
  return panggil<RincianAnggaranKas>(`/cash/${year}/${month}/lines`, {
    method: 'PATCH',
    body: JSON.stringify({ perubahan }),
  });
}

/** API-24 `POST /cash/:year/:month/lines` — baris manual, di luar anggaran (FR-19, FR-21). */
export function tambahBarisKasBulanan(
  year: number,
  month: number,
  badan: { jenis: 'penerimaan' | 'pengeluaran'; label: string; keterangan?: string },
): Promise<RincianAnggaranKas> {
  return panggil<RincianAnggaranKas>(`/cash/${year}/${month}/lines`, {
    method: 'POST',
    body: JSON.stringify(badan),
  });
}

/** API-24 `DELETE /cash/:year/:month/lines/:id` — hanya baris manual. */
export function hapusBarisKasBulanan(
  year: number,
  month: number,
  id: string,
): Promise<RincianAnggaranKas> {
  return panggil<RincianAnggaranKas>(`/cash/${year}/${month}/lines/${id}`, { method: 'DELETE' });
}

/**
 * API-26 `GET /cash/:year/:month/export?format=pdf|xlsx` — lembar kas bertanda tangan GAF
 * Manajer (US-46, FR-23). Mengembalikan Blob beserta nama berkas dari header.
 */
export async function ambilLembarKas(
  year: number,
  month: number,
  format: 'pdf' | 'xlsx',
): Promise<{ blob: Blob; nama: string }> {
  const res = await fetch(`${ALAMAT_API}/cash/${year}/${month}/export?format=${format}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    let pesan = `API menjawab ${res.status}`;
    try {
      const badan = (await res.json()) as { pesan?: string; message?: string };
      pesan = badan.pesan ?? badan.message ?? pesan;
    } catch {
      // Jawaban tanpa JSON — pesan baku dipakai.
    }
    throw new GalatApi(res.status, null, pesan);
  }
  const nama =
    /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ??
    `anggaran-kas-${year}-${String(month).padStart(2, '0')}.${format}`;
  return { blob: await res.blob(), nama };
}

/** API-25 `POST /cash/:year/:month/submit`. */
export function ajukanAnggaranKas(year: number, month: number): Promise<RingkasanAnggaranKas> {
  return panggil<RingkasanAnggaranKas>(`/cash/${year}/${month}/submit`, { method: 'POST' });
}

/** API-25 `POST /cash/:year/:month/close` — catatan opsional (FR-23c). */
export function tutupAnggaranKas(
  year: number,
  month: number,
  catatan: string | null,
): Promise<RingkasanAnggaranKas> {
  return panggil<RingkasanAnggaranKas>(`/cash/${year}/${month}/close`, {
    method: 'POST',
    body: JSON.stringify({ catatan }),
  });
}

/** API-25 `POST /cash/:year/:month/reopen` — alasan wajib, khusus Direktur. */
export function bukaKembaliAnggaranKas(
  year: number,
  month: number,
  alasan: string,
): Promise<RingkasanAnggaranKas> {
  return panggil<RingkasanAnggaranKas>(`/cash/${year}/${month}/reopen`, {
    method: 'POST',
    body: JSON.stringify({ alasan }),
  });
}

// US-34 — riwayat persetujuan pada dokumen (FR-26, ENT-23, ENT-24).

import type { EntriRiwayatPersetujuan, JenisDokumenPersetujuan } from '@hibudget/shared';
export type { EntriRiwayatPersetujuan };

/** `GET /approvals/:jenis/:id/history` — riwayat dokumen, dari yang terlama. */
export function ambilRiwayatPersetujuan(
  jenis: JenisDokumenPersetujuan,
  id: string,
): Promise<EntriRiwayatPersetujuan[]> {
  return panggil<EntriRiwayatPersetujuan[]>(
    `/approvals/${encodeURIComponent(jenis)}/${encodeURIComponent(id)}/history`,
  );
}

/** API-18 — anggaran kas tahunan A–F (US-35, FR-14d…FR-14g); nilai string desimal. */
export type KodeBagianKas = 'B1' | 'B2' | 'B3' | 'D1' | 'D2' | 'D3' | 'D4';
export type SumberKas = 'anggaran' | 'jurnal' | 'manual';
export interface DeretKas {
  bulan: string[];
  total: string;
}
export interface BarisKas extends DeretKas {
  id: string | null;
  label: string;
  sumber: SumberKas;
  keterangan: string;
  dapatDiisi: boolean;
  dapatDihapus: boolean;
  refType: string | null;
  refId: string | null;
}
export interface KelompokKas extends DeretKas {
  kunci: string;
  label: string;
  keterangan: string;
  baris: BarisKas[];
  /** US-37 — hanya kelompok B2: RUL-12 dan proyek kategori itu (`id` = project_year). */
  rekonsiliasi?: RekonsiliasiKategori;
  pilihanProyek?: { id: string; kode: string; nama: string }[];
}
export interface RekonsiliasiKategori {
  kategori: KategoriPendapatan;
  anggaran: string;
  rencana: string;
  selisih: string;
}
export interface BagianKas extends DeretKas {
  kode: KodeBagianKas;
  label: string;
  sumber: SumberKas;
  keterangan: string;
  baris: BarisKas[];
  kelompok: KelompokKas[];
  /** Peringatan kecil, mis. akun tanpa Aturan Waktu Kas pada D2 (RUL-06, US-40). */
  peringatan?: string[];
}
export interface KasTahunan {
  tahun: number;
  dokumen: { id: string; version: number; status: string };
  bolehIsi: boolean;
  saldoAwalTahun: { nilai: string; keterangan: string };
  bagian: BagianKas[];
  saldoAwal: string[];
  penerimaan: DeretKas;
  tersedia: string[];
  pengeluaran: DeretKas;
  surplus: DeretKas;
  saldoAkhir: string[];
  saldoTerendah: { bulan: number; nilai: string };
  memo: {
    piutang: string[] | null;
    piutangAwal: string | null;
    hutang: string[] | null;
    /** BR-20 — nilai Desember memo dokumen tahun lalu (US-41). */
    bawaanTahunLalu: { piutang: string; hutang: string } | null;
  };
}

export function ambilKasTahunan(year: number): Promise<KasTahunan> {
  return panggil<KasTahunan>(`/annual/${year}/cash`);
}

/** API-20 — rencana invoice tahun berjalan B2 (US-37, FR-14e); nilai rupiah penuh. */
export interface RencanaInvoice {
  id: string;
  category: KategoriPendapatan;
  number: string;
  issueMonth: number;
  amount: string;
  projectYearId: string | null;
  lineId: string;
  bulan: string[];
}

export function tambahRencanaInvoice(
  year: number,
  badan: {
    category: KategoriPendapatan;
    number: string;
    issueMonth: number;
    amount: string;
    projectYearId?: string | null;
  },
): Promise<RencanaInvoice> {
  return panggil<RencanaInvoice>(`/annual/${year}/cash/planned-invoices`, {
    method: 'POST',
    body: JSON.stringify(badan),
  });
}

export function hapusRencanaInvoice(year: number, id: string): Promise<void> {
  return panggil<void>(`/annual/${year}/cash/planned-invoices/${id}`, { method: 'DELETE' });
}

/** API-19 — jadwal per bulan baris B1, B2, B3, D1, D4 (rupiah penuh, string desimal). */
export function ubahJadwalKas(
  year: number,
  perubahan: { lineId: string; month: number; amount: string }[],
): Promise<{ diubah: number }> {
  return panggil<{ diubah: number }>(`/annual/${year}/cash/lines`, {
    method: 'PATCH',
    body: JSON.stringify({ perubahan }),
  });
}

/** API-21 — hasil tarik piutang terbuka ke B1 (US-36); hutang D1 menyusul (US-39). */
export interface HasilTarikPiutang {
  potret: string;
  ditambah: number;
  diperbarui: number;
  dihapus: number;
  total: number;
  sisa: string;
  /** `potret_belum_31_desember` bila potret lebih awal dari 31 Desember (K-52). */
  peringatan: string[];
}
/** Bagian hutang & kewajiban (D1) jawaban API-21 (US-39). */
export type HasilTarikHutang = HasilTarikPiutang;
export interface HasilTarikAging {
  /** `null` bila belum ada potret piutang terbuka. */
  piutang: HasilTarikPiutang | null;
  /** `null` bila belum ada potret hutang terbuka (US-39). */
  hutang: HasilTarikHutang | null;
}

/** API-21 — tarik piutang (B1) dan hutang & kewajiban (D1) terbuka dari Jurnal. */
export function tarikAgingKas(year: number): Promise<HasilTarikAging> {
  return panggil<HasilTarikAging>(`/annual/${year}/cash/pull-aging`, { method: 'POST' });
}

/** US-38 — menambah baris manual B3 (penerimaan lain) atau D4 (pajak & setoran lain). */
export function tambahBarisKas(
  year: number,
  badan: { section: 'B3' | 'D4'; label: string },
): Promise<BarisKas> {
  return panggil<BarisKas>(`/annual/${year}/cash/lines`, {
    method: 'POST',
    body: JSON.stringify(badan),
  });
}

/** US-38 — menghapus baris manual B3/D4 beserta jadwalnya. */
export function hapusBarisKas(year: number, id: string): Promise<{ dihapus: string }> {
  return panggil<{ dihapus: string }>(`/annual/${year}/cash/lines/${id}`, { method: 'DELETE' });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-48 / US-51 — sinkronisasi Jurnal (API-32, API-33, FR-36, FR-37).
// ───────────────────────────────────────────────────────────────────────────────

export interface RunSinkron {
  id: string;
  pemicu: 'terjadwal' | 'manual';
  mulai: string;
  selesai: string | null;
  status: 'berjalan' | 'selesai' | 'gagal';
  periodeDari: string | null;
  periodeSampai: string | null;
  counts: Record<string, unknown> | null;
  galat: string | null;
  oleh: string | null;
}

export interface BarisDataSinkron {
  kode: string;
  nama: string;
  dipakaiUntuk: string;
  jumlah: number;
  satuan: string;
}

export interface StatusSinkron {
  sumber: 'mcp' | 'csv' | 'tidak_ada';
  gateway: 'mcp' | 'tiruan';
  tersedia: boolean;
  pesanTakTersedia: string | null;
  jadwal: string;
  sedangBerjalan: boolean;
  terakhirBerhasil: string | null;
  periodeDari: string | null;
  periodeSampai: string | null;
  data: BarisDataSinkron[];
  riwayat: RunSinkron[];
}

/** API-32 `GET /sync/status`. */
export function ambilStatusSinkron(): Promise<StatusSinkron> {
  return panggil<StatusSinkron>('/sync/status');
}

/** FR-36b — sumber data realisasi yang sedang dipakai (untuk penanda pada layar realisasi). */
export interface SumberData {
  sumber: 'mcp' | 'csv' | 'tidak_ada';
  mcpTersedia: boolean;
  diperbarui: string | null;
  periodeDari: string | null;
  periodeSampai: string | null;
  berkas: string | null;
  oleh: string | null;
}

/** `GET /sync/source`. */
export function ambilSumberData(): Promise<SumberData> {
  return panggil<SumberData>('/sync/source');
}

/** API-33 `POST /sync/run` — memicu sinkronisasi manual. */
export function picuSinkron(): Promise<RunSinkron> {
  return panggil<RunSinkron>('/sync/run', { method: 'POST' });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-52 — pemetaan produk Jurnal → proyek (SRS-I06, K-16).
// ───────────────────────────────────────────────────────────────────────────────

export interface ProdukTakTerpetakan {
  produkId: string | null;
  produkNama: string | null;
  jumlahInvoice: number;
  /** String desimal rupiah penuh. */
  totalInvoice: string;
}

export interface PilihanProyekPemetaan {
  id: string;
  kode: string;
  nama: string;
  produkId: string | null;
  produkNama: string | null;
}

export interface LaporanPemetaan {
  takTerpetakan: ProdukTakTerpetakan[];
  jumlahInvoiceTakTerpetakan: number;
  proyek: PilihanProyekPemetaan[];
}

/** `GET /sync/unmapped-products` — invoice yang produknya belum dipetakan ke proyek. */
export function ambilPemetaanProduk(): Promise<LaporanPemetaan> {
  return panggil<LaporanPemetaan>('/sync/unmapped-products');
}

export interface BarisTagProyek {
  tag: string;
  proyek: { id: string; code: string; name: string } | null;
  jumlahPenjualan: number;
  jumlahBiaya: number;
  nilaiPenjualan: string;
  nilaiBiaya: string;
}

export interface LaporanTagProyek {
  year: number;
  baris: BarisTagProyek[];
  belumTerdaftar: number;
}

/** `GET /sync/project-tags` (API-49) — tag proyek pada transaksi Jurnal hasil sinkron terakhir. */
export function ambilTagProyek(year: number): Promise<LaporanTagProyek> {
  return panggil<LaporanTagProyek>(`/sync/project-tags?year=${year}`);
}

/** `POST /sync/product-mapping` — memetakan produk Jurnal ke proyek (hak kelola_master). */
export function petakanProduk(
  produkId: string,
  projectId: string,
): Promise<{ invoiceDiperbarui: number }> {
  return panggil('/sync/product-mapping', {
    method: 'POST',
    body: JSON.stringify({ produkId, projectId }),
  });
}

/** `DELETE /sync/product-mapping/:projectId` — melepas pemetaan sebuah proyek. */
export function lepasPemetaanProduk(projectId: string): Promise<{ invoiceDiperbarui: number }> {
  return panggil(`/sync/product-mapping/${projectId}`, { method: 'DELETE' });
}

// ───────────────────────────────────────────────────────────────────────────────
// US-57 — API-28 Anggaran vs Realisasi (FR-38, FR-54).
// ───────────────────────────────────────────────────────────────────────────────

export interface BarisAvr {
  kode: string;
  nama: string;
  anggaran: string;
  realisasi: string | null;
  varians: string | null;
  serapan: number | null;
  warna: 'merah' | 'kuning' | 'hijau' | null;
  peringatan: boolean;
}

export interface KelompokAvr extends BarisAvr {
  akun: BarisAvr[];
}

export interface LaporanAvr {
  tahun: number;
  dari: number;
  sampai: number;
  dokumen: { id: string; version: number; status: string };
  bulanTerealisasi: number[];
  status: 'penuh' | 'sebagian' | 'kosong';
  sebab: string | null;
  /** Memo PPN (K-53/K-54): penjualan pada laporan ini tanpa PPN. */
  memoPpn: { pajak: string; totalInvoice: string } | null;
  /** US-88 B — serapan penjualan tahunan terhadap Target Penjualan (satu-satunya serapan penjualan). */
  serapanPenjualan: {
    target: string | null;
    realisasiYtd: string | null;
    rasio: number | null;
    warna: 'merah' | 'kuning' | 'hijau' | null;
    peringatan: boolean;
  };
  pendapatan: { akun: BarisAvr[]; total: BarisAvr };
  hpp: { kelompok: KelompokAvr[]; total: BarisAvr };
  opex: { kelompok: KelompokAvr[]; total: BarisAvr };
  labaOperasional: BarisAvr;
}

export function ambilAnggaranVsRealisasi(
  year: number,
  dari: number,
  sampai: number,
): Promise<LaporanAvr> {
  return panggil<LaporanAvr>(`/reports/budget-vs-actual?year=${year}&from=${dari}&to=${sampai}`);
}

// ───────────────────────────────────────────────────────────────────────────────
// US-58 — laporan Pendapatan: Invoice vs Kas (API-29, FR-39, FR-55, K-35).
// ───────────────────────────────────────────────────────────────────────────────

export interface DeretPendapatan {
  /** 12 bulan; `null` = realisasi belum tersedia ("—"). Nilai rupiah penuh (string desimal). */
  bulan: (string | null)[];
  total: string | null;
}

export interface BlokKategoriPendapatan {
  kode: 'carry_over' | 'contracted' | 'committed' | 'leads' | 'tak_terpetakan';
  anggaran: DeretPendapatan;
  /** Invoice termasuk PPN. */
  invoice: DeretPendapatan;
  pajak: DeretPendapatan;
  /** Penjualan tanpa PPN: dasar serapan (K-54). */
  tanpaPpn: DeretPendapatan;
  kas: DeretPendapatan;
  piutang: DeretPendapatan;
}

export interface BarisProyekPendapatan {
  id: string;
  kode: string;
  nama: string;
  kategori: BlokKategoriPendapatan['kode'] | null;
  invoice: string | null;
  kas: string | null;
  /** US-88 C — nilai proyek setahun, invoice tanpa PPN, dan rasio; `tertaut: false` = belum tertaut ke Jurnal. */
  nilaiProyek: string;
  invoiceTanpaPpn: string | null;
  tertaut: boolean;
  rasioInvoice: number | null;
  /** US-99 — HPP rencana, margin rencana, dan margin realisasi. */
  hppRencana: string;
  marginRencana: MarginProyek;
  realisasi: MarginRealisasi;
}

/** US-99 — margin per kategori pada laporan Penjualan. */
export interface RingkasanMarginKategori {
  kategori: KategoriPendapatan;
  nilaiProyek: string;
  hppRencana: string;
  marginRencana: MarginProyek;
  realisasi: MarginRealisasi;
}

export interface RingkasanInvoiceProyek {
  kategori: 'carry_over' | 'contracted';
  nilaiProyek: string;
  invoiceTanpaPpn: string | null;
  rasio: number | null;
  belumTertaut: number;
}

export interface LaporanPendapatan {
  tahun: number;
  dari: number;
  sampai: number;
  dokumen: { id: string; version: number; status: string };
  tersedia: { invoice: boolean[]; kas: boolean[] };
  catatan: string[];
  /** US-88 B — Target Penjualan tahunan (tanpa PPN); serapan tahunan terhadapnya. */
  target: string | null;
  serapan: {
    penjualanTanpaPpnYtd: string | null;
    rasio: number | null;
    warna: 'merah' | 'kuning' | 'hijau' | null;
    peringatan: boolean;
  };
  pencapaian: Pencapaian;
  invoiceTerhadapProyek: RingkasanInvoiceProyek[];
  kategori: BlokKategoriPendapatan[];
  takTerpetakan: { invoice: DeretPendapatan; kas: DeretPendapatan; jumlahInvoice: number };
  total: {
    anggaran: DeretPendapatan;
    invoice: DeretPendapatan;
    pajak: DeretPendapatan;
    tanpaPpn: DeretPendapatan;
    /** Bulan (1–12) dengan invoice tetapi tanpa nilai PPN. */
    bulanPpnBelumTerisi: number[];
    kas: DeretPendapatan;
    kasTahunIni: DeretPendapatan;
    kasTahunLalu: DeretPendapatan;
    piutang: DeretPendapatan;
    piutangAwal: string | null;
  };
  omzet: {
    tahunLalu: DeretPendapatan;
    tahunIni: DeretPendapatan;
    total: DeretPendapatan;
    pendapatanDiakui: DeretPendapatan;
    rasioKasTerhadapInvoice: number | null;
    takDikenal: string | null;
  };
  proyek: {
    kosongSebab: string | null;
    baris: BarisProyekPendapatan[];
    margin: RingkasanMarginKategori[];
    invoiceTakTerpetakan: string | null;
    jumlahInvoiceTakTerpetakan: number;
  };
}

/** API-29 `GET /reports/revenue?year=&from=&to=`. */
export function ambilLaporanPendapatan(
  year: number,
  dari: number,
  sampai: number,
): Promise<LaporanPendapatan> {
  return panggil<LaporanPendapatan>(`/reports/revenue?year=${year}&from=${dari}&to=${sampai}`);
}

// ── US-59 — Laporan Kas Mingguan (API-30) ─────────────────────────────────────

export type WarnaSelisihKas = 'merah' | 'hijau' | null;

/** Satu sel laporan: realisasi/selisih `null` = "—". */
export interface SelLaporanKas {
  proyeksi: string;
  realisasi: string | null;
  selisih: string | null;
  warna: WarnaSelisihKas;
}

export interface BarisLaporanKas {
  jenis: 'saldo_awal' | 'bagian' | 'baris' | 'total' | 'kas_tersedia' | 'saldo_akhir';
  arah: 'penerimaan' | 'pengeluaran' | 'saldo';
  label: string;
  sumber: 'anggaran' | 'jurnal' | 'manual' | null;
  keterangan: string | null;
  akun: string | null;
  diLuarAnggaran: boolean;
  minggu: SelLaporanKas[];
  bulan: SelLaporanKas | null;
}

export interface LaporanKasMingguan {
  year: number;
  month: number;
  statusDokumen: 'draf' | 'diajukan' | 'disetujui' | 'ditutup' | null;
  gerbang: { terbuka: boolean; sebab: string | null };
  adaRealisasi: boolean;
  catatan: string[];
  baris: BarisLaporanKas[];
  ringkasan: (SelLaporanKas & { label: string; arah: 'penerimaan' | 'pengeluaran' | 'saldo' })[];
  grafik: { proyeksi: string[]; realisasi: (string | null)[] };
  pengeluaranDiLuarAnggaran: string;
}

/** API-30 `GET /reports/cash-weekly?year=&month=`. */
export function ambilLaporanKasMingguan(year: number, month: number): Promise<LaporanKasMingguan> {
  return panggil<LaporanKasMingguan>(`/reports/cash-weekly?year=${year}&month=${month}`);
}

// ───────────────────────────────────────────────────────────────────────────────
// US-53…US-55 — Dasbor (API-27, FR-46…FR-57).
// ───────────────────────────────────────────────────────────────────────────────

export type KodePeriodeDasbor = 'tahun' | 'kw1' | 'kw2' | 'kw3' | 'kw4' | 'sem1' | 'sem2';

export interface InfoPeriodeDasbor {
  kode: KodePeriodeDasbor;
  label: string;
  dari: number;
  sampai: number;
  bulan: number[];
  terealisasi: number[];
  status: 'penuh' | 'sebagian' | 'kosong';
}

export interface KategoriDasbor {
  kategori: 'carry_over' | 'contracted' | 'committed' | 'leads';
  anggaran: string;
  invoice: string | null;
  kas: string | null;
}

/** Nilai uang = string rupiah penuh; `null` = belum ada realisasi (tampil "—"). */
export interface PendapatanDasbor {
  anggaran: string[];
  invoice: (string | null)[];
  kasIni: (string | null)[];
  kasLalu: (string | null)[];
  anggaranPeriode: string;
  pendapatan: string | null;
  pajak: string | null;
  pendapatanTanpaPpn: string | null;
  omzet: string | null;
  omzetTahunIni: string | null;
  omzetTahunLalu: string | null;
  piutangAkhir: string | null;
  piutangAwal: string;
  /** US-88 B — Target Penjualan tahunan dan serapan year-to-date terhadapnya. */
  target: string | null;
  penjualanTanpaPpnYtd: string | null;
  rasioPendapatan: number | null;
  rasioTertagih: number | null;
  kategori: KategoriDasbor[];
  kategoriTakTerpetakan: { invoice: string; kas: string } | null;
}

export interface BarisKelompokDasbor {
  kode: string;
  nama: string;
  anggaran: string;
  realisasi: string | null;
  rasio: number | null;
}

export interface BiayaDasbor {
  anggaranBulan: string[];
  realisasiBulan: (string | null)[];
  anggaranPeriode: string;
  realisasi: string | null;
  rasio: number | null;
  kelompok: BarisKelompokDasbor[];
}

export interface BiayaLabaDasbor {
  hpp: BiayaDasbor;
  opex: BiayaDasbor;
  labaKotor: { anggaran: string; realisasi: string | null };
  labaOperasional: { anggaran: string; realisasi: string | null };
  rasioHppTerhadapPendapatan: number | null;
  rasioOpexTerhadapPendapatan: number | null;
}

export interface KasCapexDasbor {
  proyeksiBulan: string[];
  realisasiBulan: (string | null)[];
  saldo: { bulan: number; proyeksi: string; realisasi: string | null; selisih: string | null };
  capex: { anggaran: string; realisasi: string | null; rasio: number | null };
}

export interface Dasbor {
  tahun: number;
  periode: InfoPeriodeDasbor;
  dokumen: { status: string };
  realisasi: { tersedia: boolean; sebab: string | null; bulanTerakhir: number | null };
  pendapatan: PendapatanDasbor;
  /** US-88 A — pencapaian nilai proyek bertingkat. */
  pencapaian?: Pencapaian;
  biaya: BiayaLabaDasbor;
  kas: KasCapexDasbor;
  /** Kas: indeks 0 = Januari, `null` = dokumen belum dibuat (FR-51). */
  statusDokumen: { tahunan: string; kas: (string | null)[] };
}

/** API-27 `GET /dashboard?year=&period=`. */
export function ambilDasbor(year: number, period: KodePeriodeDasbor): Promise<Dasbor> {
  return panggil<Dasbor>(`/dashboard?year=${year}&period=${period}`);
}

/**
 * US-60 (API-31) — mengunduh laporan realisasi sebagai PDF/XLSX. `kueri` memuat parameter
 * yang sama dengan titik akhir JSON laporannya. Mengembalikan Blob beserta nama berkas.
 */
export async function ambilBerkasLaporan(
  jalur: 'budget-vs-actual' | 'revenue' | 'cash-weekly',
  kueri: string,
  format: 'pdf' | 'xlsx',
): Promise<{ blob: Blob; nama: string }> {
  const res = await fetch(`${ALAMAT_API}/reports/${jalur}/export?${kueri}&format=${format}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    let pesan = `API menjawab ${res.status}`;
    try {
      const badan = (await res.json()) as { pesan?: string; message?: string };
      pesan = badan.pesan ?? badan.message ?? pesan;
    } catch {
      // Jawaban tanpa JSON — pesan baku dipakai.
    }
    throw new GalatApi(res.status, null, pesan);
  }
  const nama =
    /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ??
    `${jalur}.${format}`;
  return { blob: await res.blob(), nama };
}

// ───────────────────────────────────────────────────────────────────────────────
// US-64…US-66 — impor CSV buku besar (FR-36a, API-34, API-35).
// ───────────────────────────────────────────────────────────────────────────────

export type FormatTanggalImpor = 'dd/mm/yyyy' | 'dd-mm-yyyy' | 'yyyy-mm-dd';
export type FormatAngkaImpor = 'titik' | 'koma';

export interface PemetaanKolom {
  akun: string | null;
  kodeAkun: string | null;
  namaAkun: string | null;
  tanggal: string | null;
  transaksi: string | null;
  nomor: string | null;
  keterangan: string | null;
  debit: string | null;
  kredit: string | null;
  saldo: string | null;
  produk: string | null;
  tags: string | null;
  formatTanggal: FormatTanggalImpor;
  formatAngka: FormatAngkaImpor;
}

export interface PeriodeImpor {
  tahun: number;
  dariBulan: number;
  sampaiBulan: number;
}

export interface TemuanImpor {
  tingkat: 'galat' | 'peringatan';
  kode: string;
  pesan: string;
}

export interface ValidasiImpor {
  jumlahBaris: number;
  jumlahSaldoAwal: number;
  totalDebit: string;
  totalKredit: string;
  selisih: string;
  terdeteksi: (PeriodeImpor & { tanggalPertama: string; tanggalTerakhir: string }) | null;
  periode: PeriodeImpor | null;
  akunTakDikenal: { jumlah: number; contoh: { kode: string; nama: string }[] };
  barisGanda: { jumlah: number; contoh: { baris: string; detail: string }[] };
  transaksiTakSeimbang: { jumlah: number; contoh: { baris: string; detail: string }[] };
  galatBaris: { jumlah: number; contoh: { baris: number; pesan: string }[] };
  bulanAkrual: number[];
  bulanKas: number[];
  ringkasan: {
    labaRugi: number;
    invoice: number;
    penerimaan: number;
    saldoBank: number;
    akunBerlabaRugi: number;
  };
  temuan: TemuanImpor[];
  bisaDiterapkan: boolean;
}

export interface DetailImpor {
  id: string;
  namaBerkas: string;
  ukuran: number;
  status: 'pratinjau' | 'diterapkan';
  diunggahOleh: string | null;
  diunggahPada: string;
  diterapkanPada: string | null;
  kolom: string[];
  contoh: string[][];
  jumlahBarisMentah: number;
  pemetaan: PemetaanKolom;
  masalahPemetaan: string[];
  profilDipakai: string | null;
  periodeDipilih: PeriodeImpor | null;
  validasi: ValidasiImpor | null;
  hasilTerapan: Record<string, unknown> | null;
}

export interface RiwayatImpor {
  id: string;
  namaBerkas: string;
  status: 'pratinjau' | 'diterapkan';
  periode: PeriodeImpor | null;
  baris: number | null;
  diunggahOleh: string | null;
  diunggahPada: string;
  diterapkanPada: string | null;
  hasil: 'diterapkan' | 'menunggu';
  galat: number;
  peringatan: number;
}

/** API-34 `POST /imports/ledger` — unggah berkas; jawaban memuat pemetaan dan hasil validasi. */
export function unggahBukuBesar(masukan: {
  namaBerkas: string;
  isi: string;
  pemetaan?: PemetaanKolom;
  namaProfil?: string;
}): Promise<DetailImpor> {
  return panggil<DetailImpor>('/imports/ledger', { method: 'POST', body: JSON.stringify(masukan) });
}

/** Mengubah pemetaan/periode dan memvalidasi ulang; opsional menyimpan profil. */
export function ubahImpor(
  id: string,
  masukan: { pemetaan?: PemetaanKolom; periode?: PeriodeImpor | null; simpanProfil?: string },
): Promise<DetailImpor> {
  return panggil<DetailImpor>(`/imports/${id}`, { method: 'PATCH', body: JSON.stringify(masukan) });
}

/** API-35 `POST /imports/:id/apply` — mengganti realisasi periode (BR-28). */
export function terapkanImpor(id: string): Promise<DetailImpor> {
  return panggil<DetailImpor>(`/imports/${id}/apply`, { method: 'POST' });
}

export function batalkanImpor(id: string): Promise<void> {
  return panggil<void>(`/imports/${id}`, { method: 'DELETE' });
}

export function ambilRiwayatImpor(): Promise<RiwayatImpor[]> {
  return panggil<RiwayatImpor[]>('/imports');
}

// ───────────────────────────────────────────────────────────────────────────────
// US-67 — impor/ekspor Excel anggaran tahunan (FR-13).
// ───────────────────────────────────────────────────────────────────────────────

export interface HasilImporExcel {
  diterapkan: boolean;
  lembar: { nama: string; baris: number; selBerubah: number }[];
  totalSelBerubah: number;
  galat: { lembar: string; baris: number | null; pesan: string }[];
  peringatan: string[];
  contoh: {
    lembar: string;
    akun: string;
    nama: string;
    kategori: string | null;
    bulan: string;
    lama: string;
    baru: string;
  }[];
}

/** `GET /annual/:year/lines/export` — berkas .xlsx satu lembar per tab isian. */
export async function ambilExcelAnggaran(year: number): Promise<{ blob: Blob; nama: string }> {
  const res = await fetch(`${ALAMAT_API}/annual/${year}/lines/export`, { credentials: 'include' });
  if (!res.ok) throw new GalatApi(res.status, null, `API menjawab ${res.status}`);
  const nama =
    /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ??
    `Anggaran-Tahunan-${year}.xlsx`;
  return { blob: await res.blob(), nama };
}

/** `POST /annual/:year/lines/import` — `terapkan: false` hanya memeriksa dan menampilkan pratinjau. */
export function imporExcelAnggaran(
  year: number,
  isiBase64: string,
  terapkan: boolean,
): Promise<HasilImporExcel> {
  return panggil<HasilImporExcel>(`/annual/${year}/lines/import`, {
    method: 'POST',
    body: JSON.stringify({ isi: isiBase64, terapkan }),
  });
}
