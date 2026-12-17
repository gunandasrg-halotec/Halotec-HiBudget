-- Pembalikan manual migrasi US-81 (Prisma tidak menjalankan berkas ini otomatis).
ALTER TABLE "real_invoice" DROP COLUMN "tax_amount";
