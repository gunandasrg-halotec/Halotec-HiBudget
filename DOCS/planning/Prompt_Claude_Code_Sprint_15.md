# Prompt Claude Code — Sprint 15 (HiBudget)

Salin blok di bawah ini apa adanya sebagai perintah pertama ke sesi Claude Code.

```
Kerjakan Sprint 15 di DOCS/planning/Sprint_15_Backlog_HiBudget.md (US-92 sampai US-100). Baca DOCS/CURRENT.md lebih dulu.
Commit setiap US secara terpisah (US-xx: <perubahan>). Pakai satu cabang dan buka hanya satu PR untuk seluruh sprint, sehingga hanya ada satu kali merge.
```

## Yang perlu diketahui sebelum mulai

- `git pull` dulu: dokumen Sprint 15 baru digabung lewat PR #74 (21 Des 2026).
- **Mockup adalah acuan utama** (K-01): `DOCS/design/mockup/index.html` **rev. 7** sudah memuat seluruh layar sprint ini. Bila mockup dan PRD/SRS berbeda, ikuti mockup dan catat perbedaannya di `DOCS/issues/`.
- Acuan: PRD v1.0 rev. 21 (FR-03a, FR-07a, FR-37a, FR-55a, BR-11a, BR-12a) · SRS v1.0 rev. 21 (ENT-07, ENT-09a, ENT-15 `source`, ENT-29, RUL-35 … RUL-38, API-48, API-49, SRS-I07, SRS-U07a) · keputusan K-58, K-59, K-60.
- Sesi ini tidak menyunting `DOCS/` selain menambah berkas di `DOCS/issues/` dan `DOCS/handover/` (AGENTS.md butir 3).

## Isi sprint

**A. HPP per proyek (K-58)**
- US-92 skema `project_cost_line` dan proyeksi HPP ke baris dokumen tahunan; HPP umum manual tidak boleh tertimpa; Leads tidak diproyeksikan.
- US-93 dialog HPP proyek dan form Tambah proyek (beberapa akun HPP sekaligus, margin rencana dihitung saat diketik).
- US-94 tab HPP: ringkasan, HPP proyek hanya-baca per kategori → proyek → akun, HPP umum manual.
- US-95 margin rencana per proyek dan laba kotor rencana.
- US-96 impor/ekspor Excel: lembar HPP proyek per Kode Proyek dan lembar HPP umum.

**B. Kode proyek dan realisasi per proyek (K-59, K-60)**
- US-97 kode proyek wajib `#Client_Jenis_Nama_Tahun`, disusun dari empat isian, dinormalkan (tiap bagian jadi huruf dan angka saja; garis bawah hanya memisah bagian), unik, terkunci setelah dipakai di Jurnal. Jenis proyek menentukan akun penjualan.
- US-98 sinkron tag transaksi Jurnal (`transaction_tag_tags`, `transaction_tag_get_taggings`) untuk invoice **dan** biaya, disimpan sebagai `project_actual`; tag tak dikenal dilaporkan tanpa menghentikan sinkronisasi; pemetaan produk tetap sebagai cadangan.
- US-99 margin realisasi per proyek di Proyek & Kategori dan laporan Penjualan.

**C. Antarmuka**
- US-100 isian angka berformat `#.###` di seluruh layar (SRS-U07a). `type="number"` tidak dipakai lagi.

## Hal yang mudah terlewat

1. **Proyeksi tidak menimpa HPP umum.** Nilai efektif per akun × bulan = proyeksi + manual. Pakai pola `apps/api/src/proyek/proyeksi.ts` dari US-86.
2. **Versi dokumen lama tidak berubah**; dokumen diajukan atau ditutup menolak perubahan (BR-02, ERR-03).
3. **Leads** tidak masuk rencana Laba Rugi maupun Anggaran Kas, tetapi nilai dan biayanya tetap tersimpan.
4. **Akun kelompok 5-40000 (PPh 22/23)** selalu HPP umum, tidak pernah HPP proyek.
5. **Proyek lama berkode `P-27-xx`** (data uji) perlu kode baru lewat skrip satu kali atau dikosongkan; tulis pilihannya di PR.
6. **Tag Jurnal**: Halotec sudah punya 37 tag, sebagian bukan proyek (nama PIC seperti `#Anton`) dan sebagian masih memakai titik. Pencocokan sama persis, huruf besar-kecil diabaikan. HiBudget **tidak pernah menulis ke Jurnal** (BR-04).
7. **Impor CSV buku besar tidak memuat tag**; nyatakan keadaan itu di layar.
8. Hak baru: `ubah_hpp_proyek` (Asisten Manajer Finance, GAF Manajer, Direktur). Jangan memperluas hak peran lain.

## Tindak lanjut Sprint 14 yang masih terbuka

- Jalankan `pnpm -F api db:kosongkan-penjualan -- --tulis` pada dokumen draf 2027 bila belum dijalankan.
- Perbandingan visual 1440 px terhadap mockup untuk Sprint 13 dan 14 belum dilakukan; catat temuannya di `DOCS/issues/`.

## Definition of Done

`pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos; `CHANGELOG.md` diperbarui; tiap US satu commit; satu cabang dan satu PR; penyimpangan dari SRS dan mockup ditulis di `DOCS/issues/`; layar diperiksa pada keadaan terisi dan kosong, tahun draf dan terkunci, desktop dan ponsel, dibandingkan dengan Mockup rev. 7 pada lebar 1440 px.
