import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AksesModule } from './akses/akses.module.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { KesehatanModule } from './kesehatan/kesehatan.module.js';
import { NotifikasiModule } from './notifikasi/notifikasi.module.js';
import { PenggunaModule } from './pengguna/pengguna.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UndanganModule } from './undangan/undangan.module.js';
import { TahunAnggaranModule } from './tahun-anggaran/tahun-anggaran.module.js';
import { AkunModule } from './akun/akun.module.js';
import { ProyekModule } from './proyek/proyek.module.js';
import { AturanKasModule } from './aturan-kas/aturan-kas.module.js';
import { AnggaranTahunanModule } from './anggaran-tahunan/anggaran-tahunan.module.js';
import { AnggaranKasModule } from './anggaran-kas/anggaran-kas.module.js';
import { CapexModule } from './capex/capex.module.js';
import { BarisAnggaranModule } from './baris-anggaran/baris-anggaran.module.js';
import { LabaRugiModule } from './laba-rugi/laba-rugi.module.js';
import { PersetujuanModule } from './persetujuan/persetujuan.module.js';
import { KasTahunanModule } from './kas-tahunan/kas-tahunan.module.js';
import { JurnalGatewayModule } from './jurnal/gateway/jurnal.module.js';
import { RealisasiModule } from './realisasi/realisasi.module.js';
import { SinkronisasiModule } from './sinkronisasi/sinkronisasi.module.js';
import { ImporModule } from './impor/impor.module.js';
import { PengingatModule } from './pengingat/pengingat.module.js';
import { LaporanModule } from './laporan/laporan.module.js';
import { EksporLaporanModule } from './laporan/ekspor/ekspor.module.js';
import { AvrModule } from './laporan/avr/avr.module.js';
import { LaporanKasMingguanModule } from './laporan/kas-mingguan.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    JurnalGatewayModule,
    AuditModule,
    AuthModule,
    AksesModule,
    NotifikasiModule,
    UndanganModule,
    PenggunaModule,
    TahunAnggaranModule,
    AkunModule,
    ProyekModule,
    AturanKasModule,
    AnggaranTahunanModule,
    AnggaranKasModule,
    CapexModule,
    BarisAnggaranModule,
    LabaRugiModule,
    PersetujuanModule,
    KasTahunanModule,
    RealisasiModule,
    SinkronisasiModule,
    ImporModule,
    PengingatModule,
    LaporanModule,
    AvrModule,
    LaporanKasMingguanModule,
    EksporLaporanModule,
    KesehatanModule,
  ],
})
export class AppModule {}
