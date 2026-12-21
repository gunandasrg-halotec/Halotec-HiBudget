-- Pembalikan manual migrasi US-92 (Prisma tidak menjalankan berkas ini otomatis).
-- Nilai efektif HPP (`amount`) tetap; hanya pemisahan proyeksi vs manual yang hilang.
DROP TABLE "project_cost_line";
ALTER TABLE "annual_budget_line" DROP COLUMN "project_amount";
