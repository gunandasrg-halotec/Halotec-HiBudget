# Aturan perintah sprint untuk Claude Code

Dicatat 14 Desember 2026 atas permintaan pemilik produk.

Setiap perintah kepada Claude Code untuk menjalankan sprint harus memuat aturan ini:

- Tiap US di-commit terpisah (`US-xx: <perubahan>`).
- Satu sprint hanya memakai satu cabang dan satu PR, sehingga hanya ada satu kali merge.

Backlog sprint baru juga harus menulis Definition of Done sesuai aturan ini, bukan "satu cerita = satu PR".

## Templat perintah

```
Kerjakan Sprint <N> di DOCS/planning/Sprint_<N>_Backlog_HiBudget.md (<US awal> sampai <US akhir>). Baca DOCS/CURRENT.md lebih dulu.
Commit setiap US secara terpisah (US-xx: <perubahan>). Pakai satu cabang dan buka hanya satu PR untuk seluruh sprint, sehingga hanya ada satu kali merge.
```
