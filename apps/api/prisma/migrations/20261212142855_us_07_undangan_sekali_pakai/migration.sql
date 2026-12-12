-- CreateEnum
CREATE TYPE "tujuan_undangan" AS ENUM ('undangan', 'setel_ulang');

-- AlterTable
ALTER TABLE "user_invitation" ADD COLUMN     "purpose" "tujuan_undangan" NOT NULL DEFAULT 'undangan',
ADD COLUMN     "revoked_at" TIMESTAMPTZ(3);
