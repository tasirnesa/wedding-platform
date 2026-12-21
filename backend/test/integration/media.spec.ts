import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('/media', () => {
  let app: INestApplication;
  // setup-env.js points the photo folder at a temporary place for tests.
  const directory = process.env.UPLOAD_DIR ?? '';
  const fileName = `photo-spec-${Date.now()}.jpg`;
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: jest.fn() })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    app.useLogger(false);
    await app.init();

    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(join(directory, fileName), bytes);
  });

  afterAll(async () => {
    await app.close();
    await fs.rm(join(directory, fileName), { force: true });
  });

  it('serves a saved photo at the address stored for it', async () => {
    const response = await request(app.getHttpServer()).get(`/media/${fileName}`).expect(200);

    expect(response.headers['content-type']).toContain('image/jpeg');
    // The name of a photo never changes, so browsers are told they may keep it.
    expect(response.headers['cache-control']).toContain('immutable');
    expect(response.body).toEqual(bytes);
  });

  it('answers 404 for a photo that does not exist', async () => {
    await request(app.getHttpServer()).get('/media/does-not-exist.jpg').expect(404);
  });

  it('never lists the photo folder', async () => {
    await request(app.getHttpServer()).get('/media/').expect(404);
    await request(app.getHttpServer()).get('/media').expect(404);
  });

  it('keeps photos outside the API prefix', async () => {
    await request(app.getHttpServer()).get(`/api/media/${fileName}`).expect(404);
  });
});
