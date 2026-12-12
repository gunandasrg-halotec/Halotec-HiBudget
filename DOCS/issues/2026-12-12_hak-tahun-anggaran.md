# Isu Arsitek — Hak membuat tahun anggaran tidak ada di matriks SRS §6.2

**Untuk** : Arsitek · Pemilik produk · **Dari** : sesi Claude Code (US-13)
**Tanggal** : 2026-12-12
**Acuan** : SRS v1.0 §6.2 · Mockup v1.0 `P.tahun`, `P.user`, `NAV` · API-05 · FR-01
**Status** : Terbuka
**Memblokir** : Tidak

## Kondisi sekarang

Matriks hak akses SRS §6.2 tidak punya baris untuk membuat tahun anggaran atau mengubah saldo
kas awal. Mockup menampilkan tombol **+ Buat tahun anggaran** untuk GAF Manajer, Admin, dan
Super User, menu **Tahun Anggaran** hanya untuk Direktur, GAF Manajer, dan Admin, dan teks hak
GAF Manajer di layar Pengguna & Peran menyebut "tahun anggaran".

## Yang dikerjakan (mengikuti mockup, K-01)

- Kemampuan baru `kelola_tahun_anggaran` di `packages/shared/src/hak.ts`: GAF Manajer dan
  Admin; Direktur lewat Super User.
- `POST /fiscal-years` butuh `kelola_tahun_anggaran`.
- `PATCH /fiscal-years/:year` (saldo kas awal) butuh `kelola_tahun_anggaran` **atau**
  `isi_anggaran_kas_tahunan` (Asisten Manajer Finance), karena saldo kas awal adalah isian
  anggaran kas (FR-16). AMF tidak melihat menu Tahun Anggaran; ia akan mengubahnya dari tab
  Kas Tahunan (Sprint 5).
- Status tahun anggaran **tidak** diubah lewat API-05. Status mengikuti dokumen anggaran
  tahunan (FR-01, K-24) dan berpindah lewat API-17 (US-19, Sprint 4).

## Usulan

Tambahkan satu baris pada SRS §6.2: "Membuat tahun anggaran — Dir (Super User), GAF, Admin".

## Keputusan

<diisi arsitek/pemilik produk>
