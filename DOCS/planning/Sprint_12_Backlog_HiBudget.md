# Sprint 12 Backlog — HiBudget: Connector Mekari Halotec

**Tanggal** : 2026-12-16 · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` @ `1b178ce` (catat hash terbaru di deskripsi PR bila berbeda)
**Acuan** : SRS v1.0 rev. 13 (SRS-A02, SRS-A04, SRS-I01 … SRS-I06, SRS-I12, SRS-O02, RUL-32) · FR-31 … FR-37 · K-03, K-07, K-39, K-41, K-45 · `guides/Connector_Mekari_Halotec.md`
**Cara kerja** : mengikuti `Backlog_dan_Sprint_HiBudget_v1.0.md`; K-45 (tiap US satu commit, satu sprint satu PR)

## Tujuan sprint
MCP Jurnal sudah terbit sebagai connector **mekari-halotec**. Sprint ini mengisi `JurnalGatewayMcp` yang selama ini masih penjaga tempat (SRS-I02, RSK-01), sehingga realisasi produksi tertarik otomatis dari Mekari Jurnal PT Halotec Indonesia. Impor CSV tetap ada sebagai jalur cadangan (K-27, K-39).

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-76 | `JurnalGatewayMcp` tersambung ke connector mekari-halotec | M | P1 | 1 |
| US-77 | Metode realisasi `JurnalGatewayMcp` dari tool mekari-halotec | L | P1 | 2 |
| US-78 | Konfigurasi produksi dan pesan ketersediaan | S | P1 | 3 |

## Keadaan kode saat ini (dari pembacaan `main` @ `1b178ce`)
- `apps/api/src/jurnal/gateway/antarmuka.ts` mendefinisikan `JurnalGateway` dalam istilah domain (SRS-I01). Antarmuka ini **tidak diubah**.
- `apps/api/src/jurnal/gateway/mcp.ts` (`JurnalGatewayMcp`) masih selalu melempar `JurnalTidakTersedia`. Hanya berkas ini (beserta berkas pendukung baru di folder yang sama) yang perlu diisi; modul lain tidak berubah.
- `jurnal.module.ts` memilih sumber lewat `JURNAL_SUMBER` (`tiruan` | `mcp`, bawaan `mcp` di produksi).
- Variabel lingkungan yang sudah ditetapkan SRS-O02 dan `.env.example`: **`MCP_JURNAL_URL`** dan **`MCP_JURNAL_TOKEN`**. Jangan membuat nama variabel baru.
- `deploy.yml` belum menulis kedua variabel itu ke `.env` server.
- Pesan tak tersedia di `mcp.ts` menyebut `JURNAL_MCP_URL` (terbalik dari nama yang berlaku).

## Tentang connector
Rinciannya ada di `DOCS/guides/Connector_Mekari_Halotec.md`. Ringkasnya:
- Endpoint `https://mcp-mekari.halotec.my.id/mcp`, MCP over HTTP (Streamable HTTP), header `Authorization: Bearer <token>`.
- Tanpa token yang sah server menjawab **404**: anggap itu "token salah atau tidak ada".
- Read-only (217 tool). Rate limit dan kuota API Mekari dipakai bersama klien lain.
- Jangan pakai `purchase_invoices_get_purchase_payments` dan `purchase_invoices_get_register_tiny_url` (skema inputnya tidak valid).

## Pemetaan awal metode → tool
Kandidat di bawah disusun dari daftar tool connector. **Pastikan dengan `tools/list` dan contoh respons sungguhan** sebelum memetakan, lalu catat pemetaan akhir di deskripsi PR.

| Metode `JurnalGateway` | Kandidat tool mekari-halotec | Dipakai untuk |
| :--- | :--- | :--- |
| `periksaKetersediaan` | `companies_active` (atau `accounts_list` dengan batas kecil) | FR-37 |
| `daftarAkun` | `accounts_list` | ENT-05, FR-02 |
| `labaRugiBulanan` | `profit_loss_list` per bulan; cadangan `general_ledger_get_api_v1_general_ledger` | ENT-27, FR-31 |
| `invoicePenjualan` | `sales_invoices_list` (+ `sales_invoices_get` bila produk/tag tidak ikut) | ENT-28, FR-32 |
| `penerimaanPembayaran` | `receive_payments_list` | ENT-29, FR-33 |
| `saldoBank` | `bank_summary_bank_summary` atau `balance_sheet_list` per akhir bulan | ENT-30, FR-34 |
| `perolehanAset` | `asset_asset_managements` | ENT-31, FR-35 |
| `pengeluaranKas` | `general_ledger_get_api_v1_general_ledger` untuk akun kas/bank (RUL-32) | K-41 |
| `umurPiutang` | `aged_receivables_aged_receivables` | ENT-32, FR-35a |
| `umurHutang` | `aged_payables_aged_payables` | ENT-33, FR-35a |
| `daftarProduk` | `products_list` + `product_categories_product_categories` | ENT-07, FR-03, K-16 |

---

## US-76 — `JurnalGatewayMcp` tersambung ke connector mekari-halotec

**Sebagai** pengelola sistem, **saya ingin** API HiBudget tersambung ke connector mekari-halotec **agar** realisasi bisa dibaca dari Jurnal tanpa membuka credential Mekari ke aplikasi.

**Kriteria penerimaan**
1. `JurnalGatewayMcp` memakai `@modelcontextprotocol/sdk` (StreamableHTTPClientTransport) ke `MCP_JURNAL_URL` dengan header `Authorization: Bearer ${MCP_JURNAL_TOKEN}`.
2. Bila `MCP_JURNAL_URL` atau `MCP_JURNAL_TOKEN` kosong, perilakunya sama seperti sekarang: `JurnalTidakTersedia` dan modul realisasi nonaktif (FR-37). Aplikasi tetap dapat start.
3. Token hanya dipakai di server: tidak dikirim ke web, tidak ditaruh di URL, dan tidak masuk log, pesan galat, `sync_run.error`, atau Log Audit. Header Authorization disamarkan di logger.
4. Hanya tool baca di **daftar izin (allowlist)** eksplisit yang boleh dipanggil. Panggilan ke tool lain ditolak sebelum dikirim.
5. Setiap panggilan punya timeout. 429/5xx dicoba ulang dengan backoff terbatas; 404 tidak dicoba ulang. Panggilan tidak dijalankan paralel, dan paginasi ditangani sampai habis.
6. `periksaKetersediaan`, `daftarAkun`, dan `daftarProduk` berfungsi.

**Uji:** uji unit dengan server MCP tiruan untuk kasus sukses, 404, 429 lalu berhasil, timeout, paginasi, tool di luar daftar izin, dan konfigurasi kosong. Tambahkan uji bahwa token tidak muncul di log maupun respons API. Perbarui `gateway.test.ts` seperlunya.

---

## US-77 — Metode realisasi `JurnalGatewayMcp`

**Sebagai** staf keuangan, **saya ingin** realisasi terisi dari Mekari Jurnal **agar** Anggaran vs Realisasi, Pendapatan, dan Laporan Kas Mingguan memakai data pembukuan sebenarnya.

**Kriteria penerimaan**
1. Delapan metode sisanya (`labaRugiBulanan`, `invoicePenjualan`, `penerimaanPembayaran`, `saldoBank`, `perolehanAset`, `pengeluaranKas`, `umurPiutang`, `umurHutang`) mengembalikan tipe domain yang sudah ada dari tool mekari-halotec.
2. Pemetaan nilai mengikuti aturan yang sudah berlaku: Rupiah (K-34), basis akrual untuk laba rugi (K-06), pengeluaran kas dari mutasi kredit akun kas/bank tanpa pemindahan antarrekening (RUL-32), produk sebagai proyek (K-16, SRS-I06).
3. Penulisan salinan tetap lewat jalur yang ada (`SalinanRealisasiService`) sehingga SRS-A02 dan SRS-I12/K-39 tetap berlaku: hanya bulan yang benar-benar dikembalikan sumber yang diganti.
4. Kegagalan satu jenis data membuat `sync_run` gagal tanpa menghapus data lama (SRS-I05).
5. Hasil sinkron pertama dibandingkan dengan potret CSV yang sudah ada di produksi untuk satu bulan (mis. November 2026); selisihnya dicatat di deskripsi PR. Bila ada selisih yang tidak dapat dijelaskan, tulis berkas di `DOCS/issues/`.

**Uji:** uji pemetaan per metode dengan contoh respons tool (disimpan sebagai fixture tanpa data rahasia), dan uji e2e sinkronisasi dengan server MCP tiruan. **E2e tidak boleh memanggil server produksi.**

---

## US-78 — Konfigurasi produksi dan pesan ketersediaan

**Kriteria penerimaan**
1. `deploy.yml` menulis `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN` dari *repository secrets* ke `.env` server, mengikuti pola `SMTP_*`.
2. `.env.example` di akar dan di `apps/api` mencantumkan keduanya tanpa nilai, dan komentar "MCP Jurnal belum terbit" diperbarui.
3. Pesan tak tersedia memakai nama variabel yang benar (`MCP_JURNAL_URL`) di log server. Pesan yang sampai ke layar memakai bahasa pengguna tanpa nama variabel, kode acuan (K-42), token, atau URL.
4. Log server membedakan token salah (404) dari server yang tidak terjangkau.
5. Bila MCP tersedia, lencana Jurnal menampilkan "tersedia" dan tombol "Sinkronkan sekarang" aktif; bila tidak, perilaku mode cadangan tetap seperti sekarang.

**Uji:** perbarui `sinkronisasi.test.tsx` untuk pesan baru dan uji kedua keadaan lencana.

---

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Setiap US di-commit terpisah (`US-xx: <perubahan>`). Seluruh sprint memakai satu cabang dan satu PR, sehingga hanya ada satu kali merge (K-45).
- `CHANGELOG.md` diperbarui.
- Penyimpangan dari SRS ditulis di `DOCS/issues/` (sesi Claude Code tidak menyunting SRS).

## Di luar cakupan
- Mengubah antarmuka `JurnalGateway`, skema basis data, atau modul selain gateway Jurnal, sinkronisasi, deploy, dan konfigurasi.
- Menulis ke Mekari (BR-14) atau menyalakan mutations di server MCP.
- Mengubah repo `gunandasrg-halotec/mcp-mekari-halotec`.

## Catatan untuk arsitek dan pengelola
- Sebelum merge, pemilik repo mendaftarkan *repository secrets* `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN`.
- Setelah sprint selesai, arsitek memperbarui SRS-I02 (nama tool akhir) dan RSK-01 (MCP sudah terbit).
