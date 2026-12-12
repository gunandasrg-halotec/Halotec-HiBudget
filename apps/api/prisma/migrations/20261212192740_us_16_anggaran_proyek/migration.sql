-- CreateTable
CREATE TABLE "project_budget_line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_year_id" UUID NOT NULL,
    "month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "project_budget_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_budget_line_project_year_id_month_key" ON "project_budget_line"("project_year_id", "month");

-- AddForeignKey
ALTER TABLE "project_budget_line" ADD CONSTRAINT "project_budget_line_project_year_id_fkey" FOREIGN KEY ("project_year_id") REFERENCES "project_year"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bulan 1–12 (Januari–Desember).
ALTER TABLE "project_budget_line" ADD CONSTRAINT "project_budget_line_month_check" CHECK ("month" BETWEEN 1 AND 12);
