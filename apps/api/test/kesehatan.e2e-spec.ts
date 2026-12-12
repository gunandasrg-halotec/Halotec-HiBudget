import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module.js';
import { AWALAN_API } from '../src/konstanta.js';

describe('Kesehatan API (SRS-T02)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix(AWALAN_API);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
  });

  it(`GET /${AWALAN_API}/health menjawab 200 dengan status ok`, async () => {
    const res = await request(app.getHttpServer()).get(`/${AWALAN_API}/health`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.layanan).toBe('hibudget-api');
  });

  it('jalur yang tidak dikenal menjawab 404', async () => {
    const res = await request(app.getHttpServer()).get(`/${AWALAN_API}/tidak-ada`);
    expect(res.status).toBe(404);
  });
});
