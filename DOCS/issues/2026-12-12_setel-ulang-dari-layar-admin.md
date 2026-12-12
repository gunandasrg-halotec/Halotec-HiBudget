# Isu Arsitek — Tindakan "Setel ulang kata sandi" di layar Pengguna & Peran belum punya titik akhir di SRS

**Untuk** : Arsitek / Pemilik Produk · **Dari** : sesi coding (Claude Code)
**Tanggal** : 2026-12-12
**Acuan** : Mockup v1.0 layar Pengguna & Peran (`P.user`, aksi `resetPwd`) · PRD v1.0 FR-44b, FR-44d ·
SRS v1.0 API-04, API-04a, SRS-S09 · K-01, K-37
**Status** : Terbuka
**Memblokir** : Tidak — US-09 selesai dengan asumsi di bawah.

## Kondisi sekarang

Mockup menyediakan dua tindakan per baris pengguna pada layar Pengguna & Peran:

- `reinvite` — **Kirim ulang undangan**, untuk pengguna berstatus Menunggu aktivasi;
- `resetPwd` — **Setel ulang kata sandi**, untuk pengguna yang sudah aktif, dengan pesan
  "Tautan setel ulang kata sandi dikirim ke …".

Tindakan pertama sudah punya titik akhir: `POST /users/:id/invite` (API-04a, dibangun di US-07).
Tindakan kedua **tidak punya**. Yang tersedia di SRS hanyalah jalur publik
`POST /auth/forgot-password`, yang dipanggil pemilik akun sendiri dari layar masuk, menjawab
dengan kalimat yang sama untuk surel apa pun, dan tidak mencatat Admin sebagai pelaku.

Memakai jalur publik itu dari layar admin akan menghasilkan dua akibat yang tidak diinginkan:
log audit mencatat permintaan tanpa pelaku, dan Admin tidak mendapat kepastian bahwa tautannya
benar-benar terkirim (jawabannya memang sengaja kabur).

## Yang diharapkan dokumen

SRS v1.0 API-04a: `POST /users/:id/invite`, `POST /auth/activate`, `POST /auth/forgot-password`,
`POST /auth/reset-password` — "Undangan, aktivasi, dan setel ulang kata sandi lewat tautan (SRS-S09)".
PRD v1.0 FR-44d: "Untuk pengguna aktif tersedia **Setel ulang kata sandi** yang mengirim tautan,
bukan kata sandi."

Jadi PRD dan mockup sama-sama meminta tindakan ini; yang kurang hanya nama titik akhirnya di SRS.

## Usulan

Mockup acuan utama (K-01), sehingga US-09 membangun titik akhir baru yang sejajar dengan
`POST /users/:id/invite`:

- **`POST /users/:id/reset-password`** — hanya Admin dan Direktur, memakai mekanisme tautan
  SRS-S09 yang sama dengan `purpose = setel_ulang`, mencatat Admin sebagai pelaku di `audit_log`
  (`setel-ulang.dikirim`), dan mengembalikan waktu kedaluwarsa. Yang dikirim tetap **tautan**,
  bukan kata sandi — Admin tidak pernah mengetahui kata sandi siapa pun (K-37).

Diusulkan agar titik akhir ini dicantumkan pada **API-04a** di revisi SRS berikutnya. Bila
pemilik produk justru menghendaki layar admin memanggil `POST /auth/forgot-password`, titik
akhir ini dihapus dan pemanggilan di web diganti — perubahannya kecil dan terpusat di
`apps/web/src/api.ts`.

## Keputusan

<diisi arsitek/pemilik produk>
