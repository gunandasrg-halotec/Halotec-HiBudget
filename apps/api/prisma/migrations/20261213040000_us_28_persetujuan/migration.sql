-- ENT-23 — keputusan persetujuan dokumen (US-28, FR-24…FR-27).
CREATE TYPE "jenis_dokumen_persetujuan" AS ENUM ('annual', 'monthly_cash');

CREATE TYPE "keputusan_persetujuan" AS ENUM ('setuju', 'tolak');

CREATE TABLE "approval" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doc_type" "jenis_dokumen_persetujuan" NOT NULL,
    "doc_id" UUID NOT NULL,
    "role_code" TEXT NOT NULL,
    "decision" "keputusan_persetujuan" NOT NULL,
    "reason" TEXT,
    "decided_by" UUID NOT NULL,
    "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "approval_doc_type_doc_id_decided_at_idx" ON "approval"("doc_type", "doc_id", "decided_at");

-- Riwayat persetujuan tidak dapat diubah (FR-26): hanya INSERT, seperti audit_log.
CREATE FUNCTION "approval_tolak_ubah"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'approval hanya menerima INSERT (ENT-23, FR-26)'
    USING ERRCODE = '0A000';
END;
$$;

CREATE TRIGGER "approval_tanpa_update"
  BEFORE UPDATE ON "approval"
  FOR EACH STATEMENT EXECUTE FUNCTION "approval_tolak_ubah"();

CREATE TRIGGER "approval_tanpa_delete"
  BEFORE DELETE ON "approval"
  FOR EACH STATEMENT EXECUTE FUNCTION "approval_tolak_ubah"();
