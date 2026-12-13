/**
 * US-63 — penjadwal pengingat persetujuan dengan pg-boss (FR-28). Antrean
 * `pengingat-persetujuan`, setiap hari kerja pukul 07:00 WIB. Aktif dengan syarat yang sama
 * seperti `PenjadwalSinkron` (nonaktif di uji).
 */
import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import PgBoss from 'pg-boss';
import { penjadwalAktif, ZONA_JADWAL } from '../sinkronisasi/penjadwal.js';
import { PengingatPersetujuanService } from './pengingat.service.js';

export const ANTREAN_PENGINGAT = 'pengingat-persetujuan';
export const JADWAL_PENGINGAT = '0 7 * * 1-5';

@Injectable()
export class PenjadwalPengingat implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger(PenjadwalPengingat.name);
  private boss: PgBoss | null = null;
  aktif = false;

  constructor(private readonly layanan: PengingatPersetujuanService) {}

  async onModuleInit(): Promise<void> {
    if (!penjadwalAktif()) return;
    await this.mulai(process.env.DATABASE_URL!);
  }

  async mulai(connectionString: string): Promise<void> {
    try {
      const boss = new PgBoss({ connectionString, schema: 'pgboss' });
      boss.on('error', (e) => this.log.error(`pg-boss: ${e.message}`));
      await boss.start();
      await boss.createQueue(ANTREAN_PENGINGAT);
      await boss.schedule(ANTREAN_PENGINGAT, JADWAL_PENGINGAT, {}, { tz: ZONA_JADWAL });
      await boss.work(ANTREAN_PENGINGAT, async () => {
        const h = await this.layanan.jalankan();
        this.log.log(`Pengingat: ${h.dokumenDiingatkan} dokumen, ${h.penerima} penerima.`);
      });
      this.boss = boss;
      this.aktif = true;
      this.log.log(`Penjadwal pengingat aktif: ${JADWAL_PENGINGAT} ${ZONA_JADWAL}.`);
    } catch (e) {
      this.aktif = false;
      this.log.error(
        `Penjadwal pengingat tidak dapat dimulai: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.boss) await this.boss.stop({ graceful: true, timeout: 10_000 });
    this.boss = null;
    this.aktif = false;
  }
}
