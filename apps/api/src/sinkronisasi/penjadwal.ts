/**
 * US-48 — penjadwal pekerjaan sinkron dengan pg-boss (SRS-A, SRS-I03).
 *
 * Satu antrean `sinkron-jurnal`: jadwal harian 06:00 WIB (`terjadwal`) dan pemicu manual
 * (`runId`). pg-boss memakai PostgreSQL yang sama pada skema `pgboss` sehingga infrastruktur
 * tetap dua wadah. Nonaktif di uji (NODE_ENV=test) atau bila `PGBOSS_AKTIF=false`; saat
 * nonaktif, pemicu manual dijalankan langsung di dalam permintaan.
 */
import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import PgBoss from 'pg-boss';

export const ANTREAN_SINKRON = 'sinkron-jurnal';
export const JADWAL_SINKRON = '0 6 * * *';
export const ZONA_JADWAL = 'Asia/Jakarta';

interface MuatanPekerjaan {
  runId?: string;
}

export function penjadwalAktif(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.PGBOSS_AKTIF) return env.PGBOSS_AKTIF === 'true';
  return env.NODE_ENV !== 'test' && !!env.DATABASE_URL;
}

@Injectable()
export class PenjadwalSinkron implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger(PenjadwalSinkron.name);
  private boss: PgBoss | null = null;
  aktif = false;

  constructor(private readonly moduleRef: ModuleRef) {}

  async onModuleInit(): Promise<void> {
    if (!penjadwalAktif()) return;
    await this.mulai(process.env.DATABASE_URL!);
  }

  /** Dipisah dari `onModuleInit` agar dapat diuji dengan sambungan tertentu. */
  async mulai(connectionString: string): Promise<void> {
    try {
      const boss = new PgBoss({ connectionString, schema: 'pgboss' });
      boss.on('error', (e) => this.log.error(`pg-boss: ${e.message}`));
      await boss.start();
      await boss.createQueue(ANTREAN_SINKRON);
      await boss.schedule(ANTREAN_SINKRON, JADWAL_SINKRON, {}, { tz: ZONA_JADWAL });
      await boss.work<MuatanPekerjaan>(ANTREAN_SINKRON, async (pekerjaan) => {
        // pg-boss 10 menyerahkan larik pekerjaan; batchSize bawaan 1.
        for (const p of pekerjaan) await this.tangani(p.data ?? {});
      });
      this.boss = boss;
      this.aktif = true;
      this.log.log(`Penjadwal pg-boss aktif: sinkron Jurnal ${JADWAL_SINKRON} ${ZONA_JADWAL}.`);
    } catch (e) {
      // Kegagalan penjadwal tidak menggagalkan aplikasi; pemicu manual berjalan langsung.
      this.aktif = false;
      this.log.error(
        `Penjadwal pg-boss tidak dapat dimulai: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /** Mengantrekan pekerjaan sinkron manual untuk `sync_run` yang sudah dibuat. */
  async kirim(runId: string): Promise<void> {
    if (!this.boss) throw new Error('Penjadwal tidak aktif.');
    await this.boss.send(ANTREAN_SINKRON, { runId });
  }

  /** Mengerjakan satu pekerjaan: manual membawa `runId`, terjadwal tidak. */
  async tangani(muatan: MuatanPekerjaan): Promise<void> {
    // Dimuat malas agar tidak ada ketergantungan melingkar dengan SinkronisasiService.
    const { SinkronisasiService } = await import('./sinkronisasi.service.js');
    const layanan = this.moduleRef.get(SinkronisasiService, { strict: false });
    if (muatan.runId) await layanan.jalankan(muatan.runId);
    else await layanan.terjadwal();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.boss) await this.boss.stop({ graceful: true, timeout: 10_000 });
    this.boss = null;
    this.aktif = false;
  }
}
