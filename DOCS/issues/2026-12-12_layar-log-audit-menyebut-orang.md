# Isu Arsitek — Layar Log Audit menyebut orang, bukan hanya peran

**Untuk** : Arsitek / Pemilik Produk · **Dari** : sesi coding (Claude Code)
**Tanggal** : 2026-12-12
**Acuan** : Mockup v1.0 layar Log Audit (`P.audit`, `addLog`) · PRD v1.0 FR-45 · NFR-03 ·
SRS v1.0 ENT-24, API-36, SRS-A05, SRS-S08
**Status** : Ditutup (keputusan pemilik produk 2026-12-12)
**Memblokir** : Tidak — US-12 selesai dengan asumsi di bawah.

## Kondisi sekarang

Mockup menggambar Log Audit dengan tiga kolom: **Waktu**, **Pelaku**, **Kegiatan**. Kolom
Pelaku diisi `addLog(ROLES[R()], …)` — yaitu **nama peran**, bukan nama orang. Pada mockup hal
itu tidak terasa, karena panel demonya hanya punya satu pengguna per peran.

Di aplikasi sungguhan satu peran dipegang beberapa orang: ENT-01 memperbolehkan banyak
pengguna, ENT-03 memperbolehkan satu pengguna memegang beberapa peran, dan `audit_log`
menyimpan `actor_user_id` **dan** `actor_role` justru agar keduanya terbaca. Log yang hanya
menyebut "Admin" tidak dapat menjawab pertanyaan pokok audit: *siapa* yang melakukannya.

## Yang diharapkan dokumen

Mockup `P.audit`: `<td>${l.who}</td>` dengan `who = ROLES[R()]`.
PRD FR-45: "Log audit atas perubahan anggaran, persetujuan, dan sinkron."
SRS ENT-24 menyimpan `actor_user_id`, `actor_role`, `action`, `entity`, `entity_id`, `summary`.
SRS-S08: "Tindakan Super User tetap dicatat di `audit_log` dengan penanda peran."

PRD dan SRS tidak menentukan isi kolom Pelaku; yang menentukan hanya mockup.

## Usulan

US-12 tetap memakai tiga kolom mockup, dengan tiga penyesuaian kecil di dalam kolomnya:

1. **Kolom Pelaku berisi nama orang, dengan nama peran sebagai baris kecil di bawahnya.**
   Peristiwa tanpa sesi — percobaan masuk yang gagal (SRS-S04), permintaan setel ulang untuk
   surel tak dikenal — ditandai **Sistem**.
2. **Kolom Kegiatan menambahkan kode tindakan** (mis. `pengguna.ditambahkan`) sebagai baris
   kecil di bawah ringkasannya, agar baris audit dapat dicari dan dicocokkan dengan `action`
   pada ENT-24.
3. **Tombol "Muat lebih banyak"**. Mockup menggambar larik contoh yang pendek; log sungguhan
   tumbuh tanpa batas, sehingga `GET /audit` memenggal 50 baris per halaman.

Bila pemilik produk menghendaki tampilan persis mockup (hanya nama peran, tanpa kode tindakan),
perubahannya kecil dan terpusat di `apps/web/src/halaman/HalamanAudit.tsx`; titik akhirnya tidak
perlu berubah. Mohon mockup disesuaikan bila usulan ini diterima, karena mockup adalah acuan
utama (K-01).

## Keputusan

Diputuskan pemilik produk (Gunanda), 2026-12-12: kolom Pelaku tetap menyebut **nama orang
+ peran**, dan log tetap diurutkan dari yang terbaru. Lihat
`2026-12-12_perbandingan-visual-mockup-sprint-1.md`.
