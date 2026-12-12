-- CreateEnum
CREATE TYPE "jenis_akun" AS ENUM ('revenue', 'cogs', 'opex', 'other_income', 'other_expense', 'asset', 'liability', 'equity');

-- CreateEnum
CREATE TYPE "lokasi_akun" AS ENUM ('medan', 'jakarta', 'bersama');

-- CreateEnum
CREATE TYPE "status_tahun_anggaran" AS ENUM ('penyusunan', 'diajukan', 'berlaku', 'ditutup');

-- CreateEnum
CREATE TYPE "sumber_data" AS ENUM ('mcp', 'csv');

-- CreateEnum
CREATE TYPE "status_sinkronisasi" AS ENUM ('berjalan', 'selesai', 'gagal');

-- CreateEnum
CREATE TYPE "rincian_piutang" AS ENUM ('invoice', 'customer');

-- CreateTable
CREATE TABLE "fiscal_year" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "year" INTEGER NOT NULL,
    "status" "status_tahun_anggaran" NOT NULL DEFAULT 'penyusunan',
    "opening_cash" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "fiscal_year_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_group" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category_no" INTEGER,
    "category_name" TEXT,
    "sort" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "account_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "jenis_akun" NOT NULL,
    "group_code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_group" BOOLEAN NOT NULL DEFAULT false,
    "jurnal_id" TEXT,
    "synced_at" TIMESTAMPTZ(3),
    "location" "lokasi_akun" NOT NULL DEFAULT 'bersama',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_run" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source" "sumber_data" NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3),
    "status" "status_sinkronisasi" NOT NULL DEFAULT 'berjalan',
    "period_from" DATE,
    "period_to" DATE,
    "counts" JSONB,
    "error" TEXT,
    "note" TEXT,

    CONSTRAINT "sync_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "real_account_month" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fiscal_year_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "real_account_month_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "real_invoice" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "number" TEXT NOT NULL,
    "issue_date" DATE NOT NULL,
    "customer" TEXT,
    "amount" DECIMAL(18,2) NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "real_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "real_payment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "paid_date" DATE NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "bank_account" TEXT NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "real_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "real_bank_balance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "account_id" UUID NOT NULL,
    "as_of_date" DATE NOT NULL,
    "balance" DECIMAL(18,2) NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "real_bank_balance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ar_open" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fiscal_year_id" UUID,
    "snapshot_date" DATE NOT NULL,
    "granularity" "rincian_piutang" NOT NULL,
    "invoice_number" TEXT,
    "invoice_date" DATE,
    "due_date" DATE,
    "customer" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "outstanding" DECIMAL(18,2) NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "ar_open_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_year_year_key" ON "fiscal_year"("year");

-- CreateIndex
CREATE UNIQUE INDEX "account_group_code_key" ON "account_group"("code");

-- CreateIndex
CREATE UNIQUE INDEX "account_code_key" ON "account"("code");

-- CreateIndex
CREATE INDEX "account_group_code_idx" ON "account"("group_code");

-- CreateIndex
CREATE INDEX "account_type_idx" ON "account"("type");

-- CreateIndex
CREATE INDEX "real_account_month_fiscal_year_id_account_id_month_idx" ON "real_account_month"("fiscal_year_id", "account_id", "month");

-- CreateIndex
CREATE UNIQUE INDEX "real_account_month_fiscal_year_id_account_id_month_key" ON "real_account_month"("fiscal_year_id", "account_id", "month");

-- CreateIndex
CREATE INDEX "real_invoice_issue_date_idx" ON "real_invoice"("issue_date");

-- CreateIndex
CREATE UNIQUE INDEX "real_invoice_number_issue_date_key" ON "real_invoice"("number", "issue_date");

-- CreateIndex
CREATE INDEX "real_payment_paid_date_idx" ON "real_payment"("paid_date");

-- CreateIndex
CREATE INDEX "real_payment_invoice_number_idx" ON "real_payment"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "real_bank_balance_account_id_as_of_date_key" ON "real_bank_balance"("account_id", "as_of_date");

-- CreateIndex
CREATE INDEX "ar_open_snapshot_date_idx" ON "ar_open"("snapshot_date");

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_group_code_fkey" FOREIGN KEY ("group_code") REFERENCES "account_group"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_account_month" ADD CONSTRAINT "real_account_month_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_account_month" ADD CONSTRAINT "real_account_month_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_account_month" ADD CONSTRAINT "real_account_month_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_invoice" ADD CONSTRAINT "real_invoice_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_payment" ADD CONSTRAINT "real_payment_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_bank_balance" ADD CONSTRAINT "real_bank_balance_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_bank_balance" ADD CONSTRAINT "real_bank_balance_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ar_open" ADD CONSTRAINT "ar_open_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ar_open" ADD CONSTRAINT "ar_open_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;
