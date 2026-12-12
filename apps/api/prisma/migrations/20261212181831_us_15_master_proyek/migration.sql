-- CreateEnum
CREATE TYPE "kategori_pendapatan" AS ENUM ('carry_over', 'contracted', 'committed', 'leads');

-- CreateTable
CREATE TABLE "project" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "start_year" INTEGER NOT NULL,
    "jurnal_product_id" TEXT,
    "jurnal_product_name" TEXT,
    "jurnal_product_category" TEXT,
    "revenue_account_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_year" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "fiscal_year_id" UUID NOT NULL,
    "category" "kategori_pendapatan" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "project_year_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_code_key" ON "project"("code");

-- CreateIndex
CREATE INDEX "project_year_fiscal_year_id_category_idx" ON "project_year"("fiscal_year_id", "category");

-- CreateIndex
CREATE UNIQUE INDEX "project_year_project_id_fiscal_year_id_key" ON "project_year"("project_id", "fiscal_year_id");

-- AddForeignKey
ALTER TABLE "project" ADD CONSTRAINT "project_revenue_account_id_fkey" FOREIGN KEY ("revenue_account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_year" ADD CONSTRAINT "project_year_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_year" ADD CONSTRAINT "project_year_fiscal_year_id_fkey" FOREIGN KEY ("fiscal_year_id") REFERENCES "fiscal_year"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
