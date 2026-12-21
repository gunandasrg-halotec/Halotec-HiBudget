-- CreateTable
CREATE TABLE "project_actual" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "month" SMALLINT NOT NULL,
    "kind" TEXT NOT NULL,
    "account_code" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "tx_count" INTEGER NOT NULL,
    "sync_run_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_actual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jurnal_tag_seen" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tag" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" SMALLINT NOT NULL,
    "kind" TEXT NOT NULL,
    "project_id" UUID,
    "tx_count" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jurnal_tag_seen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_actual_year_month_idx" ON "project_actual"("year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "project_actual_project_id_year_month_kind_account_code_key" ON "project_actual"("project_id", "year", "month", "kind", "account_code");

-- CreateIndex
CREATE INDEX "jurnal_tag_seen_year_idx" ON "jurnal_tag_seen"("year");

-- CreateIndex
CREATE UNIQUE INDEX "jurnal_tag_seen_tag_year_month_kind_key" ON "jurnal_tag_seen"("tag", "year", "month", "kind");

-- AddForeignKey
ALTER TABLE "project_actual" ADD CONSTRAINT "project_actual_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurnal_tag_seen" ADD CONSTRAINT "jurnal_tag_seen_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

