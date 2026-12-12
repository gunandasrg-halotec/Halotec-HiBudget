# hibudget — Aplikasi HiBudget (HALOTEC)

Aplikasi penganggaran (budget) yang dirancang dan dikembangkan oleh HALOTEC.

```
hibudget/
├── DOCS/              Dokumen lintas tim — sumber kebenaran (mulai dari DOCS/CURRENT.md)
├── apps/
│   ├── api/           Backend (teknologi belum ditetapkan)
│   └── web/           Frontend (teknologi belum ditetapkan)
├── infra/docker/      docker-compose pengembangan & deploy
├── .github/workflows/ CI
└── AGENTS.md          Aturan untuk agen pengkodean
```

| Dokumen | Berkas |
| :--- | :--- |
| Versi berlaku | `DOCS/CURRENT.md` |
| PRD | `DOCS/product/` (belum ada) |
| SRS | `DOCS/specs/` (belum ada) |
| Mockup | `DOCS/design/mockup/index.html` (belum ada) |
| Keputusan | `DOCS/decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md` |

Aturan keselarasan (K-01): mockup acuan utama — setiap perubahan perilaku dimulai dari `DOCS/issues/`/backlog →
revisi **mockup → PRD & SRS menyesuaikan** → kode oleh Claude Code. Sesi perencanaan (arsitek) tidak mengubah kode aplikasi.

## Menjalankan

Belum ada. Petunjuk akan ditambahkan di `apps/api/README.md`, `apps/web/README.md`, dan `infra/docker/README.md`
setelah teknologi ditetapkan.
