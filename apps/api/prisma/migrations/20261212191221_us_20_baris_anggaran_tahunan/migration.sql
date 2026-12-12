-- CreateTable
CREATE TABLE "annual_budget_line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "annual_budget_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "category" "kategori_pendapatan",
    "month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "note" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "annual_budget_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "annual_budget_line_annual_budget_id_account_id_idx" ON "annual_budget_line"("annual_budget_id", "account_id");

-- AddForeignKey
ALTER TABLE "annual_budget_line" ADD CONSTRAINT "annual_budget_line_annual_budget_id_fkey" FOREIGN KEY ("annual_budget_id") REFERENCES "annual_budget"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "annual_budget_line" ADD CONSTRAINT "annual_budget_line_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ENT-15: unik per (dokumen, akun, kategori, bulan). Kategori kosong untuk akun non-pendapatan,
-- sehingga dijaga dua indeks parsial (NULL tidak dianggap sama oleh indeks unik biasa).
CREATE UNIQUE INDEX "annual_budget_line_unik_kategori" ON "annual_budget_line"("annual_budget_id", "account_id", "category", "month") WHERE "category" IS NOT NULL;
CREATE UNIQUE INDEX "annual_budget_line_unik_tanpa_kategori" ON "annual_budget_line"("annual_budget_id", "account_id", "month") WHERE "category" IS NULL;

-- Bulan 1–12 (Januari–Desember).
ALTER TABLE "annual_budget_line" ADD CONSTRAINT "annual_budget_line_month_check" CHECK ("month" BETWEEN 1 AND 12);
