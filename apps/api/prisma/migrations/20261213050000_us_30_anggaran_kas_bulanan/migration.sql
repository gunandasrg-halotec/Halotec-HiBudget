-- ENT-20 — dokumen anggaran kas bulanan (US-30, FR-15, FR-23a, FR-25, K-12, K-20).
-- Tabel ini dipakai ulang US-42…US-46 untuk baris dan saldo berantai.
CREATE TYPE "status_anggaran_kas" AS ENUM ('draf', 'diajukan', 'disetujui', 'ditutup');

CREATE TABLE "monthly_cash_budget" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fiscal_year_id" UUID NOT NULL,
    "month" SMALLINT NOT NULL,
    "status" "status_anggaran_kas" NOT NULL DEFAULT 'draf',
    "opening_balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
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

    CONSTRAINT "monthly_cash_budget_pkey" PRIMARY KEY ("id"),
    -- Bulan 1–12 (ENT-20 `month`).
    CONSTRAINT "monthly_cash_budget_month_check" CHECK ("month" BETWEEN 1 AND 12)
);

CREATE UNIQUE INDEX "monthly_cash_budget_fiscal_year_id_month_key" ON "monthly_cash_budget"("fiscal_year_id", "month");

ALTER TABLE "monthly_cash_budget" ADD CONSTRAINT "monthly_cash_budget_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
