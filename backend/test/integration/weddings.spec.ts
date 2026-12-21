import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  COUPLE_PHOTO_LIMITS,
  DEFAULT_INVITATION_COLORS,
  type CeremonyInvitation,
} from '@wedora/shared';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { validationFailed } from '../../src/common/utils/validation-failed';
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

/** A JPEG as small as it can be, with the bytes that identify it. */
const PHOTO = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

const startsAt = '2027-01-09T07:00:00.000Z';

const invitation: CeremonyInvitation = {
  id: 'wedding-1',
  organizationSlug: 'demo',
  slug: 'abebe-aster-abc234',
  title: 'Abebe & Aster',
  groomName: 'Abebe',
  brideName: 'Aster',
  photoUrl: null,
  message: 'Welcome!',
  language: 'en',
  timeZone: 'Africa/Addis_Ababa',
  colors: DEFAULT_INVITATION_COLORS,
  ceremony: {
    startsAt,
    venueName: 'St. Mary Church',
    venueAddress: 'Bole Road',
    mapsUrl: null,
    latitude: null,
    longitude: null,
  },
  events: [
    {
      id: 'event-1',
      type: 'ceremony',
      name: 'Wedding Ceremony',
      startsAt,
      endsAt: null,
      venueName: 'St. Mary Church',
      venueAddress: 'Bole Road',
      mapsUrl: null,
      latitude: null,
      longitude: null,
      dressCode: null,
      note: null,
    },
  ],
  gallery: [],
  createdAt: '2026-12-12T10:00:00.000Z',
};

describe('/api/weddings', () => {
  let app: INestApplication;
  let weddings: {
    create: jest.Mock;
    list: jest.Mock;
    findPublished: jest.Mock;
    update: jest.Mock;
    uploadAudio: jest.Mock;
    uploadPhoto: jest.Mock;
    listGuestMessages: jest.Mock;
    createGuestMessage: jest.Mock;
    submitRsvp: jest.Mock;
  };

  beforeAll(async () => {
    weddings = {
      create: jest.fn(),
      list: jest.fn(),
      findPublished: jest.fn(),
      update: jest.fn(),
      uploadAudio: jest.fn(),
      uploadPhoto: jest.fn(),
      listGuestMessages: jest.fn(),
      createGuestMessage: jest.fn(),
      submitRsvp: jest.fn(),
    };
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
    weddings.update.mockReset();
    weddings.uploadAudio.mockReset();
    weddings.uploadPhoto.mockReset();
    weddings.listGuestMessages.mockReset();
    weddings.createGuestMessage.mockReset();
    weddings.submitRsvp.mockReset();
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

      // The photo is the second argument; there is none here.
      expect(weddings.create).toHaveBeenCalledWith(
        {
          ...validInput,
          groomName: 'Abebe',
          timeZone: 'Africa/Addis_Ababa',
        },
        undefined,
      );
    });

    it('takes a photo beside the fields, sent as one multipart form', async () => {
      weddings.create.mockResolvedValue({ ...invitation, photoUrl: '/media/saved.jpg' });

      await request(app.getHttpServer())
        .post('/api/weddings')
        .field('groomName', 'Abebe')
        .field('brideName', 'Aster')
        .field('ceremonyDate', '2027-01-09')
        .field('ceremonyTime', '10:00')
        .field('venueName', 'St. Mary Church')
        .field('language', 'en')
        .attach('photo', PHOTO, { filename: 'us.jpg', contentType: 'image/jpeg' })
        .expect(201)
        .expect({ ...invitation, photoUrl: '/media/saved.jpg' });

      const [input, photo] = weddings.create.mock.calls[0];
      // Fields the form leaves out arrive as absent, exactly as they would in a JSON request.
      expect(input).toEqual({
        groomName: 'Abebe',
        brideName: 'Aster',
        ceremonyDate: '2027-01-09',
        ceremonyTime: '10:00',
        venueName: 'St. Mary Church',
        language: 'en',
        timeZone: 'Africa/Addis_Ababa',
      });
      expect(photo).toMatchObject({ originalname: 'us.jpg' });
      expect(photo.buffer).toEqual(PHOTO);
    });

    it('reports an invalid field the same way when a photo is sent', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings')
        .field('groomName', '')
        .attach('photo', PHOTO, { filename: 'us.jpg', contentType: 'image/jpeg' })
        .expect(400)
        .expect((response) => {
          expect(response.body.errors.map((error: { path: string }) => error.path)).toContain(
            'groomName',
          );
        });

      expect(weddings.create).not.toHaveBeenCalled();
    });

    it('cuts off a photo larger than the limit while it is still arriving', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings')
        .field('groomName', 'Abebe')
        .attach('photo', Buffer.alloc(COUPLE_PHOTO_LIMITS.MAX_BYTES + 1), {
          filename: 'too-big.jpg',
          contentType: 'image/jpeg',
        })
        .expect(413);

      expect(weddings.create).not.toHaveBeenCalled();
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

    it('rejects a venue link that is not a Google Maps URL', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings')
        .send({ ...validInput, venueMapsUrl: 'https://example.com/not-maps' })
        .expect(400)
        .expect((response) => {
          expect(response.body.errors.map((error: { path: string }) => error.path)).toContain(
            'venueMapsUrl',
          );
        });

      expect(weddings.create).not.toHaveBeenCalled();
    });

    it('rejects invalid colors with a validation error under colors', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings')
        .send({
          ...validInput,
          colors: {
            preset: 'custom',
            cardColor: 'blue',
            accentColor: '#d4af37',
            textColor: '#ffffff',
          },
        })
        .expect(400)
        .expect((response) => {
          expect(response.body.errors.map((error: { path: string }) => error.path)).toContain(
            'colors.cardColor',
          );
        });

      expect(weddings.create).not.toHaveBeenCalled();
    });

    it('accepts custom colors in JSON and in multipart form submissions', async () => {
      const customColors = {
        preset: 'custom',
        cardColor: '#0f3d2e',
        accentColor: '#d4af37',
        textColor: '#f8f4e8',
      };
      weddings.create.mockResolvedValue({ ...invitation, colors: customColors });

      await request(app.getHttpServer())
        .post('/api/weddings')
        .field('groomName', 'Abebe')
        .field('brideName', 'Aster')
        .field('ceremonyDate', '2027-01-09')
        .field('ceremonyTime', '10:00')
        .field('venueName', 'St. Mary Church')
        .field('language', 'en')
        .field('colors', JSON.stringify(customColors))
        .attach('photo', PHOTO, { filename: 'us.jpg', contentType: 'image/jpeg' })
        .expect(201);

      expect(weddings.create).toHaveBeenCalledWith(
        expect.objectContaining({ colors: customColors }),
        expect.objectContaining({ originalname: 'us.jpg' }),
      );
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

  describe('PATCH /api/weddings/:organizationSlug/:weddingSlug', () => {
    it('updates an existing invitation and returns 200', async () => {
      const updated = { ...invitation, groomName: 'Kebede', title: 'Kebede & Aster' };
      weddings.update.mockResolvedValue(updated);

      await request(app.getHttpServer())
        .patch('/api/weddings/demo/abebe-aster-abc234')
        .send({ ...validInput, groomName: 'Kebede' })
        .expect(200)
        .expect(updated);

      expect(weddings.update).toHaveBeenCalledWith(
        'demo',
        'abebe-aster-abc234',
        expect.objectContaining({ groomName: 'Kebede', timeZone: 'Africa/Addis_Ababa' }),
        undefined,
      );
    });

    it('accepts multipart updates with photo removal flag', async () => {
      weddings.update.mockResolvedValue(invitation);

      await request(app.getHttpServer())
        .patch('/api/weddings/demo/abebe-aster-abc234')
        .field('groomName', 'Abebe')
        .field('brideName', 'Aster')
        .field('ceremonyDate', '2027-01-09')
        .field('ceremonyTime', '10:00')
        .field('venueName', 'St. Mary Church')
        .field('language', 'en')
        .field('removePhoto', 'true')
        .expect(200);

      expect(weddings.update).toHaveBeenCalledWith(
        'demo',
        'abebe-aster-abc234',
        expect.objectContaining({ removePhoto: true }),
        undefined,
      );
    });

    it('answers 404 when updating an unknown invitation', async () => {
      weddings.update.mockResolvedValue(null);

      await request(app.getHttpServer())
        .patch('/api/weddings/demo/unknown')
        .send(validInput)
        .expect(404);
    });
  });

  describe('POST /api/weddings/audio', () => {
    it('accepts an uploaded ceremony audio file and returns its media URL', async () => {
      const uploaded = { url: '/media/tizita.mp3', title: 'tizita.mp3' };
      weddings.uploadAudio.mockResolvedValue(uploaded);

      await request(app.getHttpServer())
        .post('/api/weddings/audio')
        .attach('audio', Buffer.from([0x49, 0x44, 0x33, 0x03]), {
          filename: 'tizita.mp3',
          contentType: 'audio/mpeg',
        })
        .expect(201)
        .expect(uploaded);

      expect(weddings.uploadAudio).toHaveBeenCalledWith(
        expect.objectContaining({ originalname: 'tizita.mp3' }),
      );
    });
  });

  describe('POST /api/weddings/photos', () => {
    it('saves an uploaded photo and says where it can be reached', async () => {
      weddings.uploadPhoto.mockResolvedValue({ url: '/media/saved.jpg' });

      await request(app.getHttpServer())
        .post('/api/weddings/photos')
        .attach('photo', PHOTO, { filename: 'portrait.jpg', contentType: 'image/jpeg' })
        .expect(201)
        .expect({ url: '/media/saved.jpg' });

      expect(weddings.uploadPhoto).toHaveBeenCalledWith(
        expect.objectContaining({ originalname: 'portrait.jpg' }),
      );
    });

    it('refuses a request without a photo, naming the field', async () => {
      weddings.uploadPhoto.mockRejectedValue(
        validationFailed([{ path: 'photo', message: 'Please choose a photo to upload' }]),
      );

      await request(app.getHttpServer()).post('/api/weddings/photos').expect(400);
    });
  });

  describe('POST /api/weddings/:organizationSlug/:weddingSlug/rsvp', () => {
    const reply = { guestName: 'Dawit Bekele', attendance: 'attending', partySize: '2' };

    it('cleans up the reply and answers 201 with the receipt', async () => {
      const receipt = {
        invitationId: 'invitation-1',
        attendance: 'attending',
        partySize: 2,
        eventIds: [],
        respondedAt: '2026-12-19T10:00:00.000Z',
      };
      weddings.submitRsvp.mockResolvedValue(receipt);

      await request(app.getHttpServer())
        .post('/api/weddings/demo/abebe-aster-abc234/rsvp')
        .send({ ...reply, email: ' dawit@example.com ', eventIds: [] })
        .expect(201)
        .expect(receipt);

      // A blank optional field is left out, and the party size arrives as a number.
      expect(weddings.submitRsvp).toHaveBeenCalledWith('demo', 'abebe-aster-abc234', {
        guestName: 'Dawit Bekele',
        email: 'dawit@example.com',
        attendance: 'attending',
        partySize: 2,
        eventIds: [],
      });
    });

    it('refuses a reply without a name or without an answer, with one message per field', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings/demo/abebe-aster-abc234/rsvp')
        .send({ guestName: '  ', attendance: 'perhaps' })
        .expect(400)
        .expect((response) => {
          expect(response.body.errors.map((error: { path: string }) => error.path)).toEqual([
            'guestName',
            'attendance',
          ]);
        });

      expect(weddings.submitRsvp).not.toHaveBeenCalled();
    });

    it('refuses a reply that names more guests than the limit', async () => {
      await request(app.getHttpServer())
        .post('/api/weddings/demo/abebe-aster-abc234/rsvp')
        .send({ ...reply, partySize: '50' })
        .expect(400);

      expect(weddings.submitRsvp).not.toHaveBeenCalled();
    });

    it('answers 404 when there is no such invitation', async () => {
      weddings.submitRsvp.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post('/api/weddings/demo/unknown/rsvp')
        .send(reply)
        .expect(404);
    });

    it('answers 429 once a caller has sent too many replies in a short time', async () => {
      weddings.submitRsvp.mockResolvedValue({});

      const statuses: number[] = [];
      // Eight are allowed inside the window, some of which earlier tests in this file used.
      for (let attempt = 0; attempt < 9; attempt += 1) {
        const response = await request(app.getHttpServer())
          .post('/api/weddings/demo/abebe-aster-abc234/rsvp')
          .send(reply);
        statuses.push(response.status);
      }

      const accepted = statuses.filter((status) => status === 201).length;
      expect(accepted).toBeGreaterThan(0);
      expect(accepted).toBeLessThanOrEqual(8);
      expect(statuses).toContain(429);
    });
  });

  describe('/api/weddings/:organizationSlug/:weddingSlug/messages', () => {
    const wish = {
      id: 'wish-1',
      guestName: 'Dawit Bekele',
      message: 'Wishing you a lifetime of joy!',
      createdAt: '2026-12-16T10:00:00.000Z',
    };

    it('lists guest ceremony wishes', async () => {
      weddings.listGuestMessages.mockResolvedValue([wish]);

      await request(app.getHttpServer())
        .get('/api/weddings/demo/abebe-aster-abc234/messages')
        .expect(200)
        .expect([wish]);
    });

    it('validates and saves a guest ceremony wish', async () => {
      weddings.createGuestMessage.mockResolvedValue(wish);

      await request(app.getHttpServer())
        .post('/api/weddings/demo/abebe-aster-abc234/messages')
        .send({ guestName: 'Dawit Bekele', message: 'Wishing you a lifetime of joy!' })
        .expect(201)
        .expect(wish);

      await request(app.getHttpServer())
        .post('/api/weddings/demo/abebe-aster-abc234/messages')
        .send({ guestName: '', message: '' })
        .expect(400);
    });

    it('names a field of the invitation site that is not acceptable', async () => {
      await request(app.getHttpServer())
        .patch('/api/weddings/demo/abebe-aster-abc234')
        .send({
          ...validInput,
          site: { gifts: { links: [{ label: 'Registry', url: 'javascript:alert(1)' }] } },
        })
        .expect(400)
        .expect((response) => {
          expect(response.body.errors.map((error: { path: string }) => error.path)).toContain(
            'site.gifts.links.0.url',
          );
        });

      expect(weddings.update).not.toHaveBeenCalled();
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
