import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { AWALAN_API } from './konstanta.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());

  app.setGlobalPrefix(AWALAN_API);
  // Validasi masukan memakai Zod lewat nestjs-zod, dipasang bersama DTO pertama (SRS §3).
  app.enableCors({
    origin: process.env.API_CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');

  Logger.log(`API HiBudget berjalan di http://localhost:${port}/${AWALAN_API}`, 'Bootstrap');
}

void bootstrap();
