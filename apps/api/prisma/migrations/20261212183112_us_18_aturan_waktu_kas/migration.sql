-- CreateEnum
CREATE TYPE "waktu_kas" AS ENUM ('ini_w1', 'ini_w2', 'ini_w3', 'ini_w4', 'ini_rata', 'nxt_w1', 'nxt_w2', 'nxt_w3', 'nxt_w4', 'nxt_rata', 'nonkas');

-- CreateTable
CREATE TABLE "cash_rule" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "label" TEXT NOT NULL,
    "timing" "waktu_kas" NOT NULL,
    "is_capex" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "cash_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_rule_account" (
    "cash_rule_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,

    CONSTRAINT "cash_rule_account_pkey" PRIMARY KEY ("cash_rule_id","account_id")
);

-- CreateTable
CREATE TABLE "revenue_collection_rule" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fiscal_year_id" UUID NOT NULL,
    "category" "kategori_pendapatan" NOT NULL,
    "timing" "waktu_kas" NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "revenue_collection_rule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cash_rule_account_account_id_idx" ON "cash_rule_account"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "revenue_collection_rule_fiscal_year_id_category_key" ON "revenue_collection_rule"("fiscal_year_id", "category");

-- AddForeignKey
ALTER TABLE "cash_rule_account" ADD CONSTRAINT "cash_rule_account_cash_rule_id_fkey" FOREIGN KEY ("cash_rule_id") REFERENCES "cash_rule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_rule_account" ADD CONSTRAINT "cash_rule_account_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revenue_collection_rule" ADD CONSTRAINT "revenue_collection_rule_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
