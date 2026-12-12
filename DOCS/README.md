# DOCS — Dokumentasi Terpusat Aplikasi HiBudget

Folder ini adalah **satu-satunya sumber kebenaran** untuk seluruh dokumen lintas tim Aplikasi HiBudget:
PRD, mockup, SRS, dataset referensi, backlog, isu kontrak, keputusan arsitek, dan handover. Dibaca dan
dirujuk oleh **seluruh modul** aplikasi.

```
hibudget/          ← repo kode HiBudget
├── DOCS/          ← folder ini (dokumen)
├── apps/          ← kode: api, web — TIDAK menyimpan dokumen lintas tim
└── infra/         ← docker & deploy
```

**Mulai dari [`CURRENT.md`](CURRENT.md)** — daftar versi dokumen yang berlaku saat ini.

---

## 1. Alur dokumen utama: Mockup → PRD → SRS (mockup acuan utama, K-01)

| Tahap | Folder | Keluaran | Disetujui oleh |
| :--- | :--- | :--- | :--- |
| 1. PRD | `product/` | Kebutuhan bisnis & fungsional (`FR-`, `BR-`), proses penganggaran, peran pengguna | Pemilik produk |
| 2. Mockup | `design/mockup/` | Tampilan normatif tiap layar yang ditelusuri ke `FR-` di PRD | Arsitek + pemilik produk |
| 3. SRS | `specs/` | Spesifikasi teknis: entitas (`ENT-`), API (`API-`), galat (`ERR-`), aturan validasi | Arsitek / BA (HALOTEC) |

**Mockup adalah acuan utama (K-01).** Perubahan perilaku atau tampilan dimulai dari mockup; PRD dan SRS
kemudian disesuaikan mengikuti mockup. Bila berbeda, PRD/SRS yang diselaraskan ke mockup. SRS tetap memuat detail
teknis yang tidak tergambar di mockup. Alur lengkap di §3 butir 5.

## 2. Struktur folder

| Folder | Isi | Contoh |
| :--- | :--- | :--- |
| `product/` | PRD **versi berlaku saja** (satu berkas) | `PRD_HiBudget_v1.0.md` |
| `specs/` | SRS, masing-masing versi berlaku saja | `SRS_HiBudget_v1.0.md` |
| `design/` | Mockup & aset visual normatif (`mockup/`), berkas HTML mandiri bila ada | `mockup/index.html` |
| `data/` | Dataset referensi yang dirujuk PRD/SRS (kategori, master, norma) — **file kanonik** | `master_kategori.json` |
| `planning/` | Backlog sprint, rencana implementasi, checklist UAT | `Sprint1_Backlog_HiBudget.md` |
| `issues/` | Isu kontrak/penyimpangan antartim | `Isu_Backend_<Topik>.md` |
| `decisions/` | Catatan keputusan arsitek/produk yang menjadi dasar revisi PRD/SRS | `Catatan_Keputusan_<Topik>.md` |
| `handover/` | Catatan serah terima sesi/tim | `Handover_Web_2026-12-12.md` |
| `guides/` | Panduan integrasi, prompt agen & runbook | `Runbook_<Topik>.md` |
| `komersial/` | Proposal/penawaran — **internal, jangan dibagikan tanpa disaring** | `Proposal_HiBudget_v0.1.md` |
| `templates/` | Templat isu & keputusan | `ISSUE.md`, `DECISION.md` |
| `archive/` | Versi lama PRD/SRS — **hanya rujukan riwayat, jangan dipakai implementasi** | `archive/specs/SRS_…_v0.9.md` |

## 3. Aturan tata kelola

1. **Satu sumber.** Dokumen lintas tim hanya ditulis di sini. Repositori kode hanya menyimpan dokumen
   **internal modul** (README setup, konfigurasi server).
2. **Satu versi berlaku.** `product/` hanya berisi satu PRD; `specs/` hanya berisi satu versi untuk
   tiap jenis SRS. Saat menerbitkan versi baru: pindahkan versi lama ke `archive/…`, taruh versi baru,
   perbarui `CURRENT.md` — **dalam satu perubahan**.
3. **Nomor versi hanya dinaikkan atas instruksi pemilik produk (K-02)**; revisi lain disunting di tempat dan
   dicatat di Riwayat dokumen. **Nomor versi hanya dinaikkan dari versi terkini di sini.** Baca `CURRENT.md` sebelum
   menulis revisi; dilarang menerbitkan versi dari salinan lokal lama.
4. **Siapa boleh mengubah apa.**

   | Dokumen | Pemilik (penyetuju) | Tim modul boleh… |
   | :--- | :--- | :--- |
   | PRD, SRS, `data/` | Arsitek / BA (HALOTEC) | mengusulkan lewat berkas di `issues/`; **tidak** menyunting langsung |
   | `design/` | Arsitek + pemilik produk (mockup normatif) | tidak menyunting |
   | `planning/` | PM / arsitek | memperbarui status story miliknya |
   | `issues/` | tim pembuka isu | menambah, menanggapi, menutup isu yang ditujukan kepadanya |
   | `decisions/` | Arsitek / pemilik produk | membaca |
   | `handover/`, `guides/` | tim penulis | menambah berkas miliknya |
   | `komersial/` | BD / PM | tidak menyunting |

5. **Alur perubahan (K-01).** Temuan → backlog sprint dan/atau berkas baru di `issues/` (templat
   `templates/ISSUE.md`) → keputusan → catatan di `decisions/` (bila perlu) → **ubah mockup → sesuaikan PRD
   dan SRS** (disunting di tempat; versi naik hanya atas instruksi pemilik produk, K-02) → persetujuan pemilik
   produk → implementasi oleh Claude Code → isu ditandai ditutup dengan merujuk revisi dokumen.
   Sesi perencanaan (Claude chat / Cowork, peran arsitek) mengerjakan sampai persetujuan dan hanya boleh
   menyunting kode mockup; kode aplikasi hanya dikerjakan Claude Code.
6. **Penamaan berkas.**
   - PRD/SRS: `PRD_HiBudget_v<maj>.<min>.md`, `SRS_HiBudget_v<maj>.<min>.md`.
   - Isu: `Isu_<TimTujuan>_<Topik>.md`.
   - Keputusan: `Catatan_Keputusan_<Topik>.md` / `Catatan_Arsitek_<Topik>.md`.
   - Handover: `Handover_<Modul>_<YYYY-MM-DD>.md`.
   - Backlog: `Sprint<n>_Backlog_HiBudget.md`.
   - Dataset: nama tetap; versi ada **di dalam** file (`version`), bukan di nama file.
7. **Dataset di `data/` adalah kanonik.** Perubahan isi dataset selalu dimulai di sini.
8. **Kode ID tidak dinomori ulang** (`FR-`, `BR-`, `API-`, `ENT-`, `ERR-`, `SRS-`, dst.).
9. **Tidak ada struktur data ganda dengan aplikasi lain** (K-03). Data yang dimiliki aplikasi lain diambil lewat
   API/MCP aplikasi itu; kebutuhan endpoint/perubahan ditulis di SRS aplikasi pemiliknya, bukan diakali di HiBudget.
10. **Data biaya internal** (COGS, margin, RAB) hanya di `komersial/` dengan prefiks
    `CATATAN_INTERNAL_` dan tidak pernah masuk ke PRD/SRS atau dokumen untuk klien.

## 4. Proyek Claude

Salinan PRD/SRS berlaku juga diunggah ke Project Claude **"HALOTEC - HiBudget"**. Bila ada
perbedaan, **folder ini yang berlaku**; Project diperbarui menyusul.
