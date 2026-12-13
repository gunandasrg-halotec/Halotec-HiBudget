-- CreateEnum
CREATE TYPE "pemicu_sinkronisasi" AS ENUM ('terjadwal', 'manual');

-- AlterTable
ALTER TABLE "sync_run" ADD COLUMN     "trigger" "pemicu_sinkronisasi" NOT NULL DEFAULT 'terjadwal',
ADD COLUMN     "triggered_by" UUID;
