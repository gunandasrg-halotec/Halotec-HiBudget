# Isu Web — Perbandingan visual layar Sprint 1 dengan mockup v1.0

**Untuk** : Tim Web · Pemilik produk · **Dari** : sesi Claude Code (penutupan handover Sprint 1)
**Tanggal** : 2026-12-12
**Acuan** : Mockup v1.0 `DOCS/design/mockup/index.html` (`P.user`, `P.audit`, `renderSide`, modal `addUser`) · Handover Sprint 1 rev. 2 butir 2.3 · K-01
**Status** : Ditutup (perbaikan di cabang `claude/project-thread-9957zm`; tiga butir diputuskan pemilik produk 2026-12-12)
**Memblokir** : Tidak

## Cara memeriksa

Aplikasi dijalankan dari nol (`pnpm db:up`, `db:deploy`, `db:seed`, `seed:jurnal`, `seed:dev`,
`pnpm dev`) di atas cabang `feat/US-12-log-audit`, lalu dipotret dengan Playwright pada
1440×900 sebagai Admin dan Direktur. Mockup dipotret dengan ukuran yang sama, peran demo
Admin dan Direktur. Layar yang dibandingkan: kerangka tata letak (US-05), menu samping,
Pengguna & Peran beserta modal Tambah pengguna (US-09), Log Audit (US-12), dan komponen yang
dipakainya (US-04).

## Yang sudah sesuai

- Kepala halaman, garis merah di bawah bilah atas, cip "Tahun anggaran 2027", remah jalur,
  cip Jurnal, avatar pengguna.
- Kelompok dan urutan menu, penanda menu aktif, menu per peran.
- Tabel: kepala merah merek, garis kolom, baris selang-seling, cip peran dan status.
- Pengguna & Peran: kolom, isi catatan kaki, kartu "Hak tiap peran" (teks sama persis).
- Modal Tambah pengguna: bidang, urutan, dan kedua catatan sama dengan mockup.
- Log Audit: judul, keterangan, cip FR-45/NFR-03, tiga kolom.

## Beda yang sudah diperbaiki

| Layar | Mockup | Sebelumnya | Sekarang |
| :-- | :-- | :-- | :-- |
| Menu samping | Logo HALOTEC Indonesia (gambar) di atas "HiBudget" | Teks "HiBudget" + "PT Halotec Indonesia", tanpa logo | Logo yang sama, diambil dari data gambar `LOGO` pada mockup, lebar 104 px |
| Pengguna & Peran, kolom tindakan | Tautan teks "Setel ulang kata sandi · Nonaktifkan" dalam satu baris; Nonaktifkan merah, Aktifkan hijau | Dua tombol bertumpuk, baris jadi dua kali lebih tinggi | Tautan teks satu baris dengan pemisah titik tengah; tetap `<button>` agar dapat dinonaktifkan |
| Log Audit, kolom Waktu | `2027-03-30 11:02` | `12 Des 2026, 17.25` | `2026-12-12 17:27` (waktu setempat) |

## Beda yang dibiarkan, perlu keputusan

1. **Layar Masuk dan Aktivasi tidak ada di mockup.** Tidak ada acuan untuk dibandingkan.
   Layar yang sekarang sederhana dan memakai komponen yang sama (kartu, bidang isian, tombol
   utama). Pilihan: mockup ditambah kedua layar itu, atau layar yang ada diterima apa adanya.
2. **Kode pengguna.** Mockup menampilkan kode `U101`, `U102`, …; ENT-03 tidak punya kolom kode
   pengguna, sehingga layar menampilkan delapan karakter pertama UUID. Bila kode berurutan
   diinginkan, perlu kolom baru di SRS.
3. **Log Audit.** Mockup mengurutkan dari yang terlama dan hanya menyebut nama peran;
   layar mengurutkan dari yang terbaru (sesuai API-36, dan perlu agar "Muat lebih banyak"
   masuk akal) serta menyebut nama orang + peran dan kode peristiwa. Soal nama orang sudah
   dicatat di `2026-12-12_layar-log-audit-menyebut-orang.md`.

Beda kecil yang sengaja dipertahankan: tombol **Keluar** di bilah atas (mockup tidak punya
sesi), dan kelompok menu tanpa isi disembunyikan (mockup menampilkan judul kelompok kosong
untuk Admin).

## Keputusan

Diputuskan pemilik produk (Gunanda), 2026-12-12:

1. **Layar Masuk dan Aktivasi diterima apa adanya.** Mockup tidak perlu ditambah.
2. **Kode pengguna tetap potongan ID** (delapan karakter pertama UUID). Tidak ada kolom kode
   baru di ENT-03.
3. **Log Audit tetap terbaru di atas, menyebut nama orang + peran.** Tidak mengikuti urutan
   dan isi mockup.
