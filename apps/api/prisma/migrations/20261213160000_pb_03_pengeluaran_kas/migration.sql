-- PB-03 (K-41, RUL-32) — pengeluaran kas harian dari buku besar. Migrasi maju, hanya menambah tabel.
-- CreateTable
CREATE TABLE "real_cash_out" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "paid_date" DATE NOT NULL,
    "ref_number" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "source" "sumber_data" NOT NULL,
    "sync_run_id" UUID NOT NULL,

    CONSTRAINT "real_cash_out_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "real_cash_out_paid_date_idx" ON "real_cash_out"("paid_date");

-- AddForeignKey
ALTER TABLE "real_cash_out" ADD CONSTRAINT "real_cash_out_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;
