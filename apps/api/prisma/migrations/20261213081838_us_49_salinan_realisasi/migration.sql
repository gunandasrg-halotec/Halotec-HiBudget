-- AlterTable
ALTER TABLE "real_invoice" ADD COLUMN     "account_id" UUID,
ADD COLUMN     "jurnal_product_id" TEXT,
ADD COLUMN     "jurnal_product_name" TEXT,
ADD COLUMN     "paid_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
ADD COLUMN     "project_id" UUID;

-- CreateTable
CREATE TABLE "real_capex" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "asset_name" TEXT NOT NULL,
    "acquired_date" DATE NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "capex_item_id" UUID,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "real_capex_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "real_capex_acquired_date_idx" ON "real_capex"("acquired_date");

-- CreateIndex
CREATE INDEX "real_invoice_project_id_idx" ON "real_invoice"("project_id");

-- CreateIndex
CREATE INDEX "real_invoice_jurnal_product_id_idx" ON "real_invoice"("jurnal_product_id");

-- AddForeignKey
ALTER TABLE "real_invoice" ADD CONSTRAINT "real_invoice_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_invoice" ADD CONSTRAINT "real_invoice_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_capex" ADD CONSTRAINT "real_capex_capex_item_id_fkey" FOREIGN KEY ("capex_item_id") REFERENCES "capex_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_capex" ADD CONSTRAINT "real_capex_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;
