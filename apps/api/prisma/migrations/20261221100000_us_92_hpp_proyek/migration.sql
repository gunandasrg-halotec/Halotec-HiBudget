-- AlterTable
ALTER TABLE "annual_budget_line" ADD COLUMN     "project_amount" DECIMAL(18,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "project_cost_line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_year_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "month" SMALLINT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "project_cost_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_cost_line_account_id_idx" ON "project_cost_line"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_cost_line_project_year_id_account_id_month_key" ON "project_cost_line"("project_year_id", "account_id", "month");

-- AddForeignKey
ALTER TABLE "project_cost_line" ADD CONSTRAINT "project_cost_line_project_year_id_fkey" FOREIGN KEY ("project_year_id") REFERENCES "project_year"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_cost_line" ADD CONSTRAINT "project_cost_line_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

