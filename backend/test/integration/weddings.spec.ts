import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { CeremonyInvitation } from '@wedora/shared';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';
import { WeddingsService } from '../../src/modules/weddings/weddings.service';

const validInput = {
  groomName: 'Abebe',
  brideName: 'Aster',
  ceremonyDate: '2027-01-09',
  ceremonyTime: '10:00',
  venueName: 'St. Mary Church',
  venueAddress: 'Bole Road',
  message: 'Welcome!',
  language: 'en',
};

const invitation: CeremonyInvitation = {
  id: 'wedding-1',
  organizationSlug: 'demo',
  slug: 'abebe-aster-abc234',
  title: 'Abebe & Aster',
  groomName: 'Abebe',
  brideName: 'Aster',
  message: 'Welcome!',
  language: 'en',
  timeZone: 'Africa/Addis_Ababa',
  ceremony: {
    startsAt: '2027-01-09T07:00:00.000Z',
    venueName: 'St. Mary Church',
    venueAddress: 'Bole Road',
  },
  createdAt: '2026-12-12T10:00:00.000Z',
};

describe('/api/weddings', () => {
  let app: INestApplication;
  let weddings: { create: jest.Mock; list: jest.Mock; findPublished: jest.Mock };

  beforeAll(async () => {
    weddings = { create: jest.fn(), list: jest.fn(), findPublished: jest.fn() };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: jest.fn() })
      .overrideProvider(WeddingsService)
      .useValue(weddings)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    app.useLogger(false);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    weddings.create.mockReset();
    weddings.list.mockReset();
    weddings.findPublished.mockReset();
  });

  describe('POST /api/weddings', () => {
    it('creates an invitation and answers 201 with it', () => {
      weddings.create.mockResolvedValue(invitation);

      return request(app.getHttpServer())
        .post('/api/weddings')
        .send(validInput)
        .expect(201)
        .expect(invitation);
    });

    it('cleans up the input and fills in the default time zone before calling the service', async () => {
      weddings.create.mockResolvedValue(invitation);

      await request(app.getHttpServer())
        .post('/api/weddings')
        .send({ ...validInput, groomName: '  Abebe  ' })
        .expect(201);

      expect(weddings.create).toHaveBeenCalledWith({
        ...validInput,
        groomName: 'Abebe',
        timeZone: 'Africa/Addis_Ababa',
      });
    });

    it('rejects an invalid invitation with one message per invalid field', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings')
        .send({ ...validInput, groomName: '', ceremonyDate: 'tomorrow', language: 'or' })
        .expect(400)
        .expect((response) => {
          expect(response.body.message).toBe('Validation failed');
          expect(response.body.errors.map((error: { path: string }) => error.path).sort()).toEqual([
            'ceremonyDate',
            'groomName',
            'language',
          ]);
        });

      expect(weddings.create).not.toHaveBeenCalled();
    });

    it('names the date field when the date looks right but is not on the calendar', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings')
        .send({ ...validInput, ceremonyDate: '2027-02-30' })
        .expect(400)
        .expect({
          message: 'Validation failed',
          errors: [{ path: 'ceremonyDate', message: 'Enter a real calendar date' }],
        });

      expect(weddings.create).not.toHaveBeenCalled();
    });

    it('rejects an empty body', async () => {
      await request(app.getHttpServer()).post('/api/weddings').send({}).expect(400);

      expect(weddings.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/weddings', () => {
    it('lists the invitations created so far', () => {
      weddings.list.mockResolvedValue([invitation]);

      return request(app.getHttpServer()).get('/api/weddings').expect(200).expect([invitation]);
    });
  });

  describe('GET /api/weddings/:organizationSlug/:weddingSlug', () => {
    it('serves a published invitation', async () => {
      weddings.findPublished.mockResolvedValue(invitation);

      await request(app.getHttpServer())
        .get('/api/weddings/demo/abebe-aster-abc234')
        .expect(200)
        .expect(invitation);

      expect(weddings.findPublished).toHaveBeenCalledWith('demo', 'abebe-aster-abc234');
    });

    it('answers 404 when there is no such invitation', async () => {
      weddings.findPublished.mockResolvedValue(null);

      const response = await request(app.getHttpServer())
        .get('/api/weddings/demo/unknown')
        .expect(404);

      expect(response.body).toMatchObject({ statusCode: 404, message: 'Invitation not found' });
    });
  });

  describe('routing', () => {
    it('keeps /health at the root, outside /api', async () => {
      await request(app.getHttpServer()).get('/health').expect(200);
      await request(app.getHttpServer()).get('/api/health').expect(404);
    });

    it('does not expose the API without its prefix', async () => {
      await request(app.getHttpServer()).get('/weddings').expect(404);
    });
  });
});
