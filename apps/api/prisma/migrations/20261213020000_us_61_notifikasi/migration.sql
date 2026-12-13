-- CreateEnum
CREATE TYPE "saluran_kirim" AS ENUM ('email', 'inapp', 'wa');

-- CreateEnum
CREATE TYPE "peristiwa_notifikasi" AS ENUM ('diajukan', 'disetujui', 'ditolak', 'ditutup', 'dibuka', 'pengingat');

-- CreateEnum
CREATE TYPE "jenis_dokumen_notifikasi" AS ENUM ('annual', 'monthly_cash');

-- CreateEnum
CREATE TYPE "status_notifikasi" AS ENUM ('menunggu', 'terkirim', 'gagal');

-- CreateTable
CREATE TABLE "notification" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "channel" "saluran_kirim" NOT NULL,
    "event" "peristiwa_notifikasi" NOT NULL,
    "doc_type" "jenis_dokumen_notifikasi" NOT NULL,
    "doc_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "status" "status_notifikasi" NOT NULL DEFAULT 'menunggu',
    "error" TEXT,
    "sent_at" TIMESTAMPTZ(3),
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notification_user_id_channel_read_at_idx" ON "notification"("user_id", "channel", "read_at");

-- CreateIndex
CREATE INDEX "notification_doc_type_doc_id_idx" ON "notification"("doc_type", "doc_id");

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

