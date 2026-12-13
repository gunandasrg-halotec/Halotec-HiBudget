-- US-35 — anggaran kas tahunan (ENT-17, ENT-18, ENT-19) dan hutang terbuka (ENT-33).
-- Tabel dibuat sekaligus agar US-36…US-41 tidak lagi mengubah skema.
-- CreateEnum
CREATE TYPE "bagian_kas_tahunan" AS ENUM ('B1', 'B2', 'B3', 'D1', 'D2', 'D3', 'D4');

-- CreateEnum
CREATE TYPE "sumber_baris_kas" AS ENUM ('anggaran', 'jurnal', 'manual');

-- CreateEnum
CREATE TYPE "asal_hutang" AS ENUM ('aging', 'neraca');

-- CreateTable
CREATE TABLE "annual_cash_line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "annual_budget_id" UUID NOT NULL,
    "section" "bagian_kas_tahunan" NOT NULL,
    "source" "sumber_baris_kas" NOT NULL,
    "label" TEXT NOT NULL,
    "ref_type" TEXT,
    "ref_id" UUID,
    "account_id" UUID,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "annual_cash_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "annual_cash_amount" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "annual_cash_line_id" UUID NOT NULL,
    "month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "annual_cash_amount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_invoice" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "annual_budget_id" UUID NOT NULL,
    "project_year_id" UUID,
    "category" "kategori_pendapatan" NOT NULL,
    "number" TEXT NOT NULL,
    "issue_month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "planned_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ap_open" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fiscal_year_id" UUID,
    "snapshot_date" DATE NOT NULL,
    "source_kind" "asal_hutang" NOT NULL,
    "bill_number" TEXT,
    "account_id" UUID,
    "supplier" TEXT,
    "due_date" DATE,
    "amount" DECIMAL(18,2) NOT NULL,
    "outstanding" DECIMAL(18,2) NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "ap_open_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "annual_cash_line_annual_budget_id_section_idx" ON "annual_cash_line"("annual_budget_id", "section");

-- CreateIndex
CREATE UNIQUE INDEX "annual_cash_amount_annual_cash_line_id_month_key" ON "annual_cash_amount"("annual_cash_line_id", "month");

-- CreateIndex
CREATE INDEX "planned_invoice_annual_budget_id_category_idx" ON "planned_invoice"("annual_budget_id", "category");

-- CreateIndex
CREATE INDEX "ap_open_snapshot_date_idx" ON "ap_open"("snapshot_date");

-- AddForeignKey
ALTER TABLE "annual_cash_line" ADD CONSTRAINT "annual_cash_line_annual_budget_id_fkey" FOREIGN KEY ("annual_budget_id") REFERENCES "annual_budget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "annual_cash_line" ADD CONSTRAINT "annual_cash_line_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "annual_cash_amount" ADD CONSTRAINT "annual_cash_amount_annual_cash_line_id_fkey" FOREIGN KEY ("annual_cash_line_id") REFERENCES "annual_cash_line"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_invoice" ADD CONSTRAINT "planned_invoice_annual_budget_id_fkey" FOREIGN KEY ("annual_budget_id") REFERENCES "annual_budget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_invoice" ADD CONSTRAINT "planned_invoice_project_year_id_fkey" FOREIGN KEY ("project_year_id") REFERENCES "project_year"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ap_open" ADD CONSTRAINT "ap_open_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ap_open" ADD CONSTRAINT "ap_open_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ap_open" ADD CONSTRAINT "ap_open_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bulan 1–12 (ENT-18 `month`, ENT-19 `issue_month`).
ALTER TABLE "annual_cash_amount" ADD CONSTRAINT "annual_cash_amount_month_check" CHECK ("month" BETWEEN 1 AND 12);
ALTER TABLE "planned_invoice" ADD CONSTRAINT "planned_invoice_issue_month_check" CHECK ("issue_month" BETWEEN 1 AND 12);
-- ENT-33: baris `aging` atau `neraca` — salah satu dari nomor tagihan atau akun.
ALTER TABLE "ap_open" ADD CONSTRAINT "ap_open_ref_check" CHECK ("bill_number" IS NOT NULL OR "account_id" IS NOT NULL OR "supplier" IS NOT NULL);
