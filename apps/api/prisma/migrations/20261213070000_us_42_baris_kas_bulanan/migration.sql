-- US-42 — baris dan nilai per minggu anggaran kas bulanan (ENT-21, ENT-22, FR-19, FR-20, FR-21).
-- Dibuat sekaligus untuk US-42…US-46 agar tidak ada migrasi lain pada Sprint 6.
CREATE TYPE "jenis_baris_kas_bulanan" AS ENUM ('penerimaan', 'pengeluaran');

CREATE TABLE "monthly_cash_line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "monthly_cash_budget_id" UUID NOT NULL,
    "kind" "jenis_baris_kas_bulanan" NOT NULL,
    "source" "sumber_baris_kas" NOT NULL,
    "label" TEXT NOT NULL,
    "basis_note" TEXT,
    "account_id" UUID,
    "cash_rule_id" UUID,
    "invoice_ref" TEXT,
    "derived_total" DECIMAL(18,2),
    "is_out_of_budget" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "monthly_cash_line_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "monthly_cash_amount" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "monthly_cash_line_id" UUID NOT NULL,
    "week" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "monthly_cash_amount_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "monthly_cash_amount_week_check" CHECK ("week" BETWEEN 1 AND 4)
);

CREATE INDEX "monthly_cash_line_monthly_cash_budget_id_kind_idx" ON "monthly_cash_line"("monthly_cash_budget_id", "kind");
CREATE UNIQUE INDEX "monthly_cash_amount_monthly_cash_line_id_week_key" ON "monthly_cash_amount"("monthly_cash_line_id", "week");

ALTER TABLE "monthly_cash_line" ADD CONSTRAINT "monthly_cash_line_monthly_cash_budget_id_fkey" FOREIGN KEY ("monthly_cash_budget_id") REFERENCES "monthly_cash_budget"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "monthly_cash_line" ADD CONSTRAINT "monthly_cash_line_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "monthly_cash_amount" ADD CONSTRAINT "monthly_cash_amount_monthly_cash_line_id_fkey" FOREIGN KEY ("monthly_cash_line_id") REFERENCES "monthly_cash_line"("id") ON DELETE CASCADE ON UPDATE CASCADE;
