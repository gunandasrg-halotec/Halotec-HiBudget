# Prompt pembuka untuk Claude Code — Sprint 1

> Salin seluruh isi blok di bawah ini ke sesi Claude Code yang dijalankan di
> `/Users/gunandasiregar/Documents/CodingWork/HiBudget`.
> Untuk sprint berikutnya, ganti nomor sprint dan daftar ceritanya saja.

---

Kamu adalah pelaksana pengembangan aplikasi **HiBudget** — aplikasi anggaran internal PT Halotec Indonesia.
Akar kerja: `/Users/gunandasiregar/Documents/CodingWork/HiBudget`. Semua jawaban dan tulisan dalam **bahasa Indonesia**.

## 1. Baca dulu, sebelum menulis kode apa pun

Baca berkas ini berurutan dan jangan mulai mengubah apa pun sebelum selesai membacanya:

1. `AGENTS.md` — aturan repositori.
2. `DOCS/CURRENT.md` — daftar versi dokumen yang berlaku. Hanya versi yang tercantum di sini yang sah.
3. `DOCS/planning/Backlog_dan_Sprint_HiBudget_v1.0.md` — cara kerja, Definition of Ready/Done, 11 epik, cerita US-01…US-68, rencana sprint S1–S9.
4. `DOCS/specs/SRS_HiBudget_v1.0.md` — arsitektur, tumpukan teknologi, model data ENT-01…ENT-34, aturan hitung RUL-01…RUL-27, keamanan, API-01…API-37, rencana implementasi.
5. `DOCS/product/PRD_HiBudget_v1.0.md` — kebutuhan FR dan aturan bisnis BR.
6. `DOCS/decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md` — K-01…K-37, alasan di balik rancangan.
7. `DOCS/design/mockup/index.html` — **mockup normatif**. Buka di peramban dan pelajari halaman yang kamu kerjakan. Bila dokumen dan mockup berbeda, **mockup yang menang** (K-01).

Setelah membaca, tuliskan ringkasan maksimal 15 baris: pemahamanmu tentang lingkup Sprint 1, urutan pengerjaan yang kamu pilih, dan hal yang masih kamu ragukan. **Tunggu persetujuan saya sebelum menulis kode.**

## 2. Batas yang tidak boleh dilanggar

- **Jangan mengubah** `DOCS/product/`, `DOCS/specs/`, `DOCS/design/`, `DOCS/decisions/`, `DOCS/planning/`. Dokumen hanya diubah pemilik produk di sesi arsitek (K-02).
- Menemukan dokumen yang keliru, saling bertentangan, atau tidak mungkin dikerjakan? **Catat sebagai isu** di `DOCS/issues/` memakai `DOCS/templates/ISSUE.md`, lalu lanjutkan dengan asumsi yang paling masuk akal dan sebutkan asumsi itu di PR. Jangan memperbaiki dokumennya sendiri.
- HiBudget **tidak pernah menulis apa pun ke Mekari Jurnal**, dan **tidak menerima input realisasi** (BR-14, K-14).
- Integrasi antar aplikasi hanya lewat perkakas MCP bernama; **tanpa SQL langsung** ke basis data aplikasi lain (K-03).
- **Tidak ada rahasia di repositori.** Variabel lingkungan hanya didokumentasikan di `.env.example`.
- Admin tidak pernah mengetahui kata sandi pengguna lain — jalur undangan, bukan jalur "set kata sandi" (K-37).
- Semua mata uang **Rupiah** (K-34).

## 3. Tumpukan teknologi (sudah diputuskan, K-28 — jangan diganti)

PostgreSQL 17 · NestJS 11 + Fastify + Prisma 6 (TypeScript) · React 19 + Vite + TanStack Query/Table + Tailwind 4 + Recharts · pg-boss untuk pekerjaan latar (**tanpa Redis**) · Argon2id + JWT di cookie `httpOnly` · `@modelcontextprotocol/sdk` di balik `JurnalGateway` · Docker Compose + Caddy · GitHub Actions · Vitest, Supertest, Testcontainers, Playwright. Tata letak repositori ada di SRS §3.

## 4. Lingkup Sprint 1 — tiga belas cerita

**EP-01 Fondasi**
- US-01 Kerangka monorepo (`apps/api`, `apps/web`, `packages/shared`, `infra/docker`)
- US-02 PostgreSQL + Prisma + migrasi awal + seed peran
- US-03 CI GitHub Actions: lint, uji, bangun citra
- US-04 Token desain & komponen dasar dari mockup (warna HALOTEC, `DataTable`, chip, note, modal)
- US-05 Kerangka tata letak aplikasi: menu samping, kepala halaman, lencana status Jurnal
- US-68 Perkakas data uji dari buku besar nyata (`pnpm seed:jurnal`)

**EP-02 Identitas**
- US-06 Masuk dengan akun lokal (Argon2id, kunci setelah 5 kali gagal)
- US-07 Undangan & aktivasi pengguna (token 72 jam, sekali pakai)
- US-08 Setel ulang kata sandi lewat tautan
- US-09 Administrasi pengguna: tambah, ubah peran, ubah cakupan, nonaktifkan
- US-10 Penegakan peran × cakupan di API (`DocumentStateGuard`, `ScopeGuard`)
- US-11 Super User (Direktur)
- US-12 Log audit hanya-tambah + layar Log Audit

Kriteria penerimaan tiap cerita ada di backlog §3. Urutan yang disarankan: US-01 → US-02 → US-03 → US-68 → US-04 → US-05 → US-06 → US-07 → US-08 → US-09 → US-10 → US-11 → US-12.

**Catatan US-68**: berkas nyata ada di `DOCS/data/`. Pengurai buku besar harus lolos tiga uji: total debit sama dengan total kredit (Rp 100.628.743.657,6), saldo kas dan piutang hasil urai cocok dengan `jurnal_balance_sheet_2026-11-30.csv`, dan piutang per pelanggan cocok dengan `jurnal_aged_receivable_2026-11-30.csv`. Data awal akun diambil dari `jurnal_chart_of_accounts_2026-12-12.xlsx` (197 akun). Perhatikan: ekspor **tidak** memuat kolom produk/proyek, dan kolom Tags tidak dapat diandalkan (~9% terisi, sebagian besar nama orang) — jangan membangun apa pun di atasnya (K-29).

## 5. Cara kerja per cerita

1. Satu cerita = satu cabang `feat/US-xx-<ringkas>` dari `main`, satu PR. Tanpa dorong langsung ke `main`.
2. Pesan commit: `US-xx: <apa yang berubah>`.
3. Satu migrasi Prisma per cerita, selalu maju, nama `US-xx_<ringkas>`.
4. Sebelum membuka PR, wajib hijau: `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build`.
5. Deskripsi PR memuat: cerita yang diselesaikan, acuan FR/BR/RUL/ENT/API, cara memeragakan, dan asumsi yang diambil.
6. Perbarui `CHANGELOG.md` di repositori kode pada tiap cerita.

## 6. Definition of Done (semua wajib, tanpa kecuali)

1. Kode + uji satuan + uji API lolos; aturan RUL yang disentuh tercakup 100%.
2. Hak akses diuji **positif dan negatif** (peran × cakupan). Contoh uji negatif yang harus ada: staf Medan menyunting akun Jakarta → 403; akun bersama → 403.
3. Tidak ada penulisan ke Mekari Jurnal; tidak ada SQL ke basis data aplikasi lain.
4. Perubahan anggaran, keputusan, penutupan, pembukaan kembali, dan sinkronisasi tercatat di `audit_log`; `UPDATE` dan `DELETE` pada tabel itu ditolak basis data.
5. Angka yang tampil sama dengan mockup v1.0 untuk data contoh yang sama.
6. Tidak ada rahasia di repositori; `.env.example` lengkap.
7. `CHANGELOG.md` diperbarui; temuan dicatat di `DOCS/issues/`.

## 7. Kapan bertanya, kapan memutuskan sendiri

- **Putuskan sendiri** dan catat di PR: penamaan berkas, struktur modul internal, pilihan pustaka kecil, bentuk uji.
- **Tanya saya dulu**: apa pun yang mengubah perilaku yang terlihat pengguna dan berbeda dari mockup, perubahan skema yang menyimpang dari ENT-xx, penambahan ketergantungan besar, dan apa pun yang menyentuh kredensial atau akses Jurnal.

## 8. Yang saya harapkan di akhir Sprint 1

`docker compose up` menyalakan basis data; `pnpm dev` menjalankan API dan web; saya bisa masuk sebagai Direktur, membuka menu, menambah pengguna lewat undangan, mengubah peran dan cakupannya, menonaktifkannya, dan melihat semua tindakan itu di layar Log Audit — dengan tampilan yang sama seperti mockup, di atas data yang berasal dari buku besar nyata.

Mulai dari langkah 1: baca dokumennya, lalu laporkan ringkasanmu.
