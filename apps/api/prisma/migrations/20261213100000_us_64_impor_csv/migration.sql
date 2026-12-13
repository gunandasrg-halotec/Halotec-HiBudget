-- CreateEnum
CREATE TYPE "status_impor" AS ENUM ('pratinjau', 'diterapkan');

-- CreateTable
CREATE TABLE "csv_import" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sync_run_id" UUID,
    "file_name" TEXT NOT NULL,
    "file_content" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "column_map" JSONB NOT NULL,
    "period_year" SMALLINT,
    "period_from" SMALLINT,
    "period_to" SMALLINT,
    "rows" INTEGER,
    "debit_total" DECIMAL(20,2),
    "credit_total" DECIMAL(20,2),
    "validation" JSONB,
    "status" "status_impor" NOT NULL DEFAULT 'pratinjau',
    "uploaded_by" UUID NOT NULL,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_at" TIMESTAMPTZ(3),

    CONSTRAINT "csv_import_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "csv_import_profile" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "column_map" JSONB NOT NULL,
    "headers" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "csv_import_profile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "csv_import_sync_run_id_key" ON "csv_import"("sync_run_id");

-- CreateIndex
CREATE INDEX "csv_import_uploaded_at_idx" ON "csv_import"("uploaded_at");

-- CreateIndex
CREATE UNIQUE INDEX "csv_import_profile_name_key" ON "csv_import_profile"("name");

-- AddForeignKey
ALTER TABLE "csv_import" ADD CONSTRAINT "csv_import_sync_run_id_fkey" FOREIGN KEY ("sync_run_id") REFERENCES "sync_run"("id") ON DELETE SET NULL ON UPDATE CASCADE;

