-- Pembalikan manual migrasi US-85 (Prisma tidak menjalankan berkas ini otomatis).
ALTER TABLE "annual_budget" DROP COLUMN "sales_target";
