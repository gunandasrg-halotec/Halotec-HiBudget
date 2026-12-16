# Connector mekari-halotec (MCP Mekari Halotec)

Catatan untuk arsitek dan Claude Code. Dicatat 16 Desember 2026. Connector ini adalah **MCP Jurnal** yang disebut SRS §8.1 (SRS-I01, SRS-I02).

## Ringkasan
- **Endpoint:** `https://mcp-mekari.halotec.my.id/mcp`, protokol MCP over HTTP (Streamable HTTP).
- **Server:** server prod halotec (Traefik), container `mcp-mekari-halotec`, jaringan `dokploy-network`.
- **Data:** perusahaan PT Halotec Indonesia di Mekari Jurnal.
- **Mode:** semua modul aktif (217 tool), **read-only**.

## Pemakaian di HiBudget
- Diakses hanya oleh `JurnalGatewayMcp` (`apps/api/src/jurnal/gateway/mcp.ts`), sesuai SRS-A04 dan K-03.
- Variabel lingkungan: `MCP_JURNAL_URL` (endpoint di atas) dan `MCP_JURNAL_TOKEN` (token Bearer), sesuai SRS-O02. Keduanya disimpan sebagai *repository secrets* dan ditulis ke `.env` server oleh `deploy.yml`.
- Sumber dipilih lewat `JURNAL_SUMBER` (`mcp` di produksi).

## Autentikasi dan rahasia
- Header `Authorization: Bearer <token>`. Tanpa token yang sah, server menjawab 404.
- Di sisi server MCP, token disimpan di file route Traefik `/etc/dokploy/traefik/dynamic/mcp-mekari.yml`, bukan di repo. Ganti token dengan mengubah file route tersebut, lalu perbarui secret `MCP_JURNAL_TOKEN` di repo HiBudget.
- Jangan menaruh token di URL, kode, log, commit, atau deskripsi PR.
- Credential Mekari (`MEKARI_CLIENT_ID`, `MEKARI_CLIENT_SECRET`) hanya ada di repo server MCP (GitHub secret, ditulis ke `.env` server oleh GitHub Actions). HiBudget tidak memerlukannya.

## Batas akses
- `MEKARI_ENABLE_MUTATIONS=false` dan `MEKARI_ENABLE_DESTRUCTIVE=false`: HiBudget tidak dapat membuat, mengubah, atau menghapus data Mekari lewat connector ini (BR-14).
- Mutations hanya dinyalakan bila diminta pemilik produk.
- Rate limit dan kuota API Mekari dipakai bersama oleh semua klien connector.

## Tool
- Contoh: `accounts_list`, `sales_invoices_list`, `purchase_invoices_list`, `expenses_list`, `journal_entries_list`.
- Dua tool ditolak sebagian klien karena skema inputnya memakai nama properti bergaris miring (`id/transaction_no/custom_id`), dan tidak dipakai HiBudget:
  - `purchase_invoices_get_purchase_payments`
  - `purchase_invoices_get_register_tiny_url`

## Deploy server MCP
Setiap push ke `main` di repo `gunandasrg-halotec/mcp-mekari-halotec` men-deploy ulang server secara otomatis.
