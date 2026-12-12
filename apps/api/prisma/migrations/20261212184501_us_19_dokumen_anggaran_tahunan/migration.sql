-- CreateEnum
CREATE TYPE "status_anggaran_tahunan" AS ENUM ('draf', 'diajukan', 'berlaku', 'ditutup');

-- CreateTable
CREATE TABLE "annual_budget" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fiscal_year_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "status_anggaran_tahunan" NOT NULL DEFAULT 'draf',
    "submitted_at" TIMESTAMPTZ(3),
    "submitted_by" UUID,
    "approved_gaf_at" TIMESTAMPTZ(3),
    "approved_gaf_by" UUID,
    "approved_dir_at" TIMESTAMPTZ(3),
    "approved_dir_by" UUID,
    "closed_at" TIMESTAMPTZ(3),
    "closed_by" UUID,
    "reopened_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "annual_budget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "annual_budget_fiscal_year_id_version_key" ON "annual_budget"("fiscal_year_id", "version");

-- AddForeignKey
ALTER TABLE "annual_budget" ADD CONSTRAINT "annual_budget_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- SRS-D02, BR-01: satu versi berlaku per tahun anggaran (indeks parsial).
CREATE UNIQUE INDEX "annual_budget_satu_berlaku_per_tahun"
  ON "annual_budget"("fiscal_year_id") WHERE "status" = 'berlaku';

-- Tahun yang sudah ada (mis. dari seed) mendapat dokumen versi 1. Statusnya mengikuti
-- status tahunnya: penyusunan → draf, selebihnya sama namanya.
INSERT INTO "annual_budget" ("fiscal_year_id", "version", "status", "updated_at")
SELECT "id", 1,
       CASE "status" WHEN 'penyusunan' THEN 'draf' ELSE "status"::text END::"status_anggaran_tahunan",
       CURRENT_TIMESTAMP
FROM "fiscal_year";
