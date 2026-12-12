import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Satu-satunya titik akses basis data aplikasi (SRS-A01).
 *
 * Kegagalan menyambung tidak menggagalkan API: aplikasi tetap menyala dan layar
 * kesehatan menjelaskan keadaannya (SRS-U05). Prisma menyambung ulang sendiri pada
 * kueri berikutnya.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log('Tersambung ke PostgreSQL.');
    } catch (galat) {
      this.logger.error(
        `Belum dapat menyambung ke PostgreSQL: ${galat instanceof Error ? galat.message : String(galat)}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /** Menguji sambungan dengan satu kueri ringan. */
  async periksaSambungan(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
