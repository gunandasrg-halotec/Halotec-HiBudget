# AGENTS.md — Aturan untuk agen pengkodean (Codex, Claude, dll.)

1. Aturan dokumen: `DOCS/CLAUDE.md` dan `DOCS/README.md`. Dokumen yang berlaku: `DOCS/CURRENT.md`.
2. Bila ada panduan pengembangan di `DOCS/guides/` (mis. `Prompt_Codex_Pengembangan_HiBudget.md`) — baca dan ikuti.
3. Jangan menyunting `DOCS/` selain menambah berkas di `DOCS/issues/` dan `DOCS/handover/`.
4. Kode merujuk kode PRD/SRS yang diimplementasikan (`FR-`, `BR-`, `SRS-`, `ENT-`, `CALC-`, `API-`, `ERR-`);
   commit diawali kode tersebut.
5. Data lintas aplikasi hanya lewat antarmuka domain bernama (API/MCP tool) — tanpa akses database
   langsung ke aplikasi lain, tanpa tool SQL bebas, tanpa menyalin tabel (K-03).
6. Bahasa antarmuka dan dokumen: Indonesia.
7. **Mockup acuan utama (K-01).** Perubahan dimulai dari mockup, lalu PRD & SRS disesuaikan. Bila mockup dan
   PRD/SRS berbeda, ikuti mockup dan catat perbedaannya di `DOCS/issues/`.
8. **Pembagian sesi (K-01).** Coding aplikasi hanya oleh Claude Code. Sesi perencanaan (Claude chat / Cowork)
   berperan arsitek: tidak mengubah kode aplikasi; hanya boleh menyunting kode mockup dan dokumen.
