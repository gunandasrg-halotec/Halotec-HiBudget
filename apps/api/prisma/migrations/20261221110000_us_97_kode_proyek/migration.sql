-- US-97 (K-59): kode proyek `#Client_Jenis_Nama_Tahun` sebagai tag Jurnal.
-- Menambah kolom client/jenis (boleh kosong pada proyek lama), keunikan kode tanpa membedakan
-- huruf besar-kecil, dan pemetaan jenis proyek → akun penjualan. Data lain tidak diubah.
ALTER TABLE "project" ADD COLUMN "client" TEXT;
ALTER TABLE "project" ADD COLUMN "project_type" TEXT;

-- Indeks unik parsial/ekspresi tidak dapat dinyatakan di skema Prisma (seperti `annual_budget_line`).
CREATE UNIQUE INDEX "project_code_lower_key" ON "project" (lower("code"));

CREATE TABLE "project_type_account" (
    "project_type" TEXT NOT NULL,
    "revenue_account_id" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_by" UUID,
    CONSTRAINT "project_type_account_pkey" PRIMARY KEY ("project_type")
);
ALTER TABLE "project_type_account" ADD CONSTRAINT "project_type_account_revenue_account_id_fkey"
  FOREIGN KEY ("revenue_account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Pemetaan awal (mockup `AKJ`) hanya bila akun ada di COA dan bertipe penjualan; dapat diubah di aplikasi.
INSERT INTO "project_type_account" ("project_type", "revenue_account_id", "updated_at")
SELECT v.jenis, a."id", now()
  FROM (VALUES ('Autogate', '4-10000'), ('BPA', '4-20000'), ('Maintenance', '4-30000')) AS v(jenis, kode)
  JOIN "account" a ON a."code" = v.kode AND a."type" = 'revenue' AND a."is_group" = false
ON CONFLICT DO NOTHING;
