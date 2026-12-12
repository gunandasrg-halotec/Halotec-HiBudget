-- CreateTable
CREATE TABLE "capex_item" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "asset_category" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "capex_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capex_line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "annual_budget_id" UUID NOT NULL,
    "capex_item_id" UUID NOT NULL,
    "month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "capex_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "capex_item_code_key" ON "capex_item"("code");

-- CreateIndex
CREATE INDEX "capex_line_capex_item_id_idx" ON "capex_line"("capex_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "capex_line_annual_budget_id_capex_item_id_month_key" ON "capex_line"("annual_budget_id", "capex_item_id", "month");

-- AddForeignKey
ALTER TABLE "capex_line" ADD CONSTRAINT "capex_line_annual_budget_id_fkey" FOREIGN KEY ("annual_budget_id") REFERENCES "annual_budget"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capex_line" ADD CONSTRAINT "capex_line_capex_item_id_fkey" FOREIGN KEY ("capex_item_id") REFERENCES "capex_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Bulan perolehan 1–12 (Januari–Desember).
ALTER TABLE "capex_line" ADD CONSTRAINT "capex_line_month_check" CHECK ("month" BETWEEN 1 AND 12);
