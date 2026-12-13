import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from '@nestjs/common';
import fastifyCookie from '@fastify/cookie';
import { ZodValidationPipe } from 'nestjs-zod';
import { AppModule } from './app.module.js';
import { AWALAN_API, BATAS_BADAN_PERMINTAAN } from './konstanta.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ bodyLimit: BATAS_BADAN_PERMINTAAN }),
  );

  app.setGlobalPrefix(AWALAN_API);

  // Sesi memakai cookie httpOnly (SRS-S02).
  // Tipe pengaya @fastify/cookie tidak sejalan dengan pembungkus Nest; perilakunya tepat.
  await app.register(fastifyCookie as never);

  // Validasi masukan memakai Zod lewat nestjs-zod (SRS §3).
  app.useGlobalPipes(new ZodValidationPipe());

  app.enableCors({
    origin: process.env.API_CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');

  Logger.log(`API HiBudget berjalan di http://localhost:${port}/${AWALAN_API}`, 'Bootstrap');
}

void bootstrap();
