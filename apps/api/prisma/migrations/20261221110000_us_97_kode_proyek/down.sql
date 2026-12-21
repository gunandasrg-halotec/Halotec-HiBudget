-- Pembalikan manual migrasi US-97 (Prisma tidak menjalankan berkas ini otomatis).
DROP TABLE "project_type_account";
DROP INDEX "project_code_lower_key";
ALTER TABLE "project" DROP COLUMN "project_type";
ALTER TABLE "project" DROP COLUMN "client";
