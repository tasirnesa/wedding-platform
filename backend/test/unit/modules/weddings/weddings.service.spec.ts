import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  DEFAULT_INVITATION_COLORS,
  DEFAULT_INVITATION_SITE,
  type CeremonyInvitationSite,
  type CreateCeremonyInvitationInput,
} from '@wedora/shared';
import { OrganizationsService } from '../../../../src/modules/organizations/organizations.service';
import type { PhotoStorage } from '../../../../src/modules/media/photo-storage.service';
import { TemplatesService } from '../../../../src/modules/templates/templates.service';
import { WEDDING_SELECT } from '../../../../src/modules/weddings/weddings.mapper';
import { WeddingsService } from '../../../../src/modules/weddings/weddings.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

const demoOrganization = { id: 'org-1', slug: 'demo' };
const defaultTemplateVersion = { id: 'ver-1' };

const input: CreateCeremonyInvitationInput = {
  groomName: 'Abebe',
  brideName: 'Aster',
  ceremonyDate: '2027-01-09',
  ceremonyTime: '10:00',
  venueName: 'St. Mary Church',
  venueAddress: 'Bole Road',
  message: 'Welcome!',
  language: 'en',
  timeZone: 'Africa/Addis_Ababa',
};

const startsAt = new Date('2027-01-09T07:00:00.000Z');

/** The ceremony as a row of wedding_events, as the database returns it. */
function ceremonyRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'event-1',
    event_type: 'ceremony',
    event_name: 'Wedding Ceremony',
    start_at: startsAt,
    end_at: null,
    venue_name: 'St. Mary Church',
    address: 'Bole Road',
    maps_url: null,
    latitude: null,
    longitude: null,
    dress_code: null,
    description: null,
    ...overrides,
  };
}

/** A row as the database returns it after the invitation was created. */
function weddingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'wedding-1',
    slug: 'abebe-aster-abc234',
    title: 'Abebe & Aster',
    groom_name: 'Abebe',
    bride_name: 'Aster',
    description: 'Welcome!',
    primary_language: 'en',
    timezone: 'Africa/Addis_Ababa',
    created_at: new Date('2026-12-12T10:00:00.000Z'),
    wedding_events: [ceremonyRow()],
    design_assets: [] as Record<string, unknown>[],
    invitation_pages: [] as { custom_css_tokens?: unknown; content?: unknown }[],
    ...overrides,
  };
}

function slugAlreadyTaken() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  });
}

/** A JPEG as the upload library hands it over. */
const uploadedPhoto = {
  buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
  originalname: 'us.jpg',
};
const savedPhoto = { fileName: 'saved.jpg', url: '/media/saved.jpg' };

describe('WeddingsService', () => {
  let prisma: {
    $transaction: jest.Mock;
    weddings: {
      create: jest.Mock;
      update: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    wedding_events: {
      findMany: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
    media_folders: { findFirst: jest.Mock; create: jest.Mock };
    design_assets: { findMany: jest.Mock; createMany: jest.Mock; updateMany: jest.Mock };
    invitations: { findFirst: jest.Mock; findUnique: jest.Mock; create: jest.Mock };
    rsvp_responses: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
  };
  let organizations: { ensureDemoOrganization: jest.Mock; findDemo: jest.Mock };
  let templates: { ensureDefaultVersion: jest.Mock };
  let photos: { save: jest.Mock; discard: jest.Mock; sizeOf: jest.Mock };
  let service: WeddingsService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      weddings: {
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      wedding_events: {
        findMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      media_folders: { findFirst: jest.fn(), create: jest.fn() },
      design_assets: { findMany: jest.fn(), createMany: jest.fn(), updateMany: jest.fn() },
      invitations: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
      rsvp_responses: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    };
    // The transaction hands the same client to its callback, as a real one does.
    prisma.$transaction.mockImplementation((run: (tx: unknown) => unknown) => run(prisma));
    organizations = { ensureDemoOrganization: jest.fn(), findDemo: jest.fn() };
    templates = { ensureDefaultVersion: jest.fn() };
    photos = { save: jest.fn(), discard: jest.fn(), sizeOf: jest.fn() };
    service = new WeddingsService(
      prisma as unknown as PrismaService,
      organizations as unknown as OrganizationsService,
      templates as unknown as TemplatesService,
      photos as unknown as PhotoStorage,
    );
    organizations.ensureDemoOrganization.mockResolvedValue(demoOrganization);
    templates.ensureDefaultVersion.mockResolvedValue(defaultTemplateVersion);
    photos.save.mockResolvedValue(savedPhoto);
  });

  describe('create', () => {
    beforeEach(() => {
      prisma.weddings.create.mockResolvedValue(weddingRow());
    });

    it('creates the wedding and its ceremony in one write, under the demo organization', async () => {
      await service.create(input);

      expect(organizations.ensureDemoOrganization).toHaveBeenCalledTimes(1);
      expect(prisma.weddings.create).toHaveBeenCalledTimes(1);

      const { data } = prisma.weddings.create.mock.calls[0][0];
      expect(data).toMatchObject({
        organization_id: 'org-1',
        title: 'Abebe & Aster',
        groom_name: 'Abebe',
        bride_name: 'Aster',
        description: 'Welcome!',
        status: 'published',
        calendar_type: 'gregorian',
        timezone: 'Africa/Addis_Ababa',
        primary_language: 'en',
      });
      expect(data.slug).toMatch(/^abebe-aster-[a-z0-9]{6}$/);
      expect(data.published_at).toBeInstanceOf(Date);
      expect(data.wedding_date.toISOString()).toBe('2027-01-09T00:00:00.000Z');
      expect(data.wedding_events.create).toMatchObject({
        event_type: 'ceremony',
        event_name: 'Wedding Ceremony',
        // 10:00 in Addis Ababa is 07:00 UTC.
        start_at: new Date('2027-01-09T07:00:00.000Z'),
        venue_name: 'St. Mary Church',
        address: 'Bole Road',
        is_public: true,
      });
    });

    it('stores the ceremony in the language the couple wrote in', async () => {
      await service.create({ ...input, language: 'am', groomName: 'አበበ', brideName: 'አስተር' });

      const { data } = prisma.weddings.create.mock.calls[0][0];
      expect(data.primary_language).toBe('am');
      expect(data.wedding_events.create.event_name).toBe('የሰርግ ሥርዓት');
      expect(data.slug).toMatch(/^wedding-[a-z0-9]{6}$/);
    });

    it('converts the ceremony time using the time zone it was given', async () => {
      await service.create({ ...input, timeZone: 'America/New_York' });

      const { data } = prisma.weddings.create.mock.calls[0][0];
      expect(data.timezone).toBe('America/New_York');
      expect(data.wedding_events.create.start_at.toISOString()).toBe('2027-01-09T15:00:00.000Z');
    });

    it('returns the invitation in the shape the API promises', async () => {
      await expect(service.create(input)).resolves.toEqual({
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
          startsAt: '2027-01-09T07:00:00.000Z',
          venueName: 'St. Mary Church',
          venueAddress: 'Bole Road',
          mapsUrl:
            'https://www.google.com/maps/search/?api=1&query=St.%20Mary%20Church%2C%20Bole%20Road',
          latitude: null,
          longitude: null,
        },
        createdAt: '2026-12-12T10:00:00.000Z',
        events: [
          {
            id: 'event-1',
            type: 'ceremony',
            name: 'Wedding Ceremony',
            startsAt: '2027-01-09T07:00:00.000Z',
            endsAt: null,
            venueName: 'St. Mary Church',
            venueAddress: 'Bole Road',
            mapsUrl:
              'https://www.google.com/maps/search/?api=1&query=St.%20Mary%20Church%2C%20Bole%20Road',
            latitude: null,
            longitude: null,
            dressCode: null,
            note: null,
          },
        ],
        gallery: [],
      });
    });

    it('stores the couple’s chosen card colors in invitation_pages and returns them', async () => {
      const customColors = {
        preset: 'custom',
        cardColor: '#0f3d2e',
        accentColor: '#d4af37',
        textColor: '#f8f4e8',
      };
      prisma.weddings.create.mockResolvedValue(
        weddingRow({ invitation_pages: [{ custom_css_tokens: customColors }] }),
      );

      const created = await service.create({ ...input, colors: customColors });

      expect(templates.ensureDefaultVersion).toHaveBeenCalledTimes(1);
      expect(prisma.weddings.create.mock.calls[0][0].data.invitation_pages.create).toMatchObject({
        template_version_id: 'ver-1',
        title: 'Abebe & Aster',
        custom_css_tokens: customColors,
        status: 'published',
      });
      expect(created.colors).toEqual(customColors);
    });

    it('extracts coordinates and stores the Google Maps venue link when provided', async () => {
      const mapsUrl = 'https://www.google.com/maps/place/St.+Mary/@9.0192,38.7525,17z';
      prisma.weddings.create.mockResolvedValue(
        weddingRow({
          wedding_events: [
            ceremonyRow({ maps_url: mapsUrl, latitude: '9.019200', longitude: '38.752500' }),
          ],
        }),
      );

      const created = await service.create({ ...input, venueMapsUrl: mapsUrl });

      expect(prisma.weddings.create.mock.calls[0][0].data.wedding_events.create).toMatchObject({
        maps_url: mapsUrl,
        latitude: 9.0192,
        longitude: 38.7525,
      });
      expect(created.ceremony).toMatchObject({
        mapsUrl,
        latitude: 9.0192,
        longitude: 38.7525,
      });
    });

    it('returns the photo with the invitation', async () => {
      prisma.weddings.create.mockResolvedValue(
        weddingRow({ design_assets: [{ file_url: '/media/saved.jpg' }] }),
      );

      await expect(service.create(input, uploadedPhoto)).resolves.toMatchObject({
        photoUrl: '/media/saved.jpg',
      });
    });

    it('refuses a ceremony date that does not exist, before writing anything', async () => {
      await expect(service.create({ ...input, ceremonyDate: '2027-02-30' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(organizations.ensureDemoOrganization).not.toHaveBeenCalled();
      expect(prisma.weddings.create).not.toHaveBeenCalled();
    });

    it('refuses an unknown time zone, before writing anything', async () => {
      await expect(service.create({ ...input, timeZone: 'Mars/Olympus' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.weddings.create).not.toHaveBeenCalled();
    });

    it('draws a new slug when another wedding already has the first one', async () => {
      prisma.weddings.create.mockRejectedValueOnce(slugAlreadyTaken());

      await service.create(input);

      expect(prisma.weddings.create).toHaveBeenCalledTimes(2);
    });

    it('gives up after a few slug collisions', async () => {
      const failure = slugAlreadyTaken();
      prisma.weddings.create.mockRejectedValue(failure);

      await expect(service.create(input)).rejects.toBe(failure);
      expect(prisma.weddings.create).toHaveBeenCalledTimes(3);
    });

    it('passes other database errors straight through', async () => {
      const failure = new Error('connection lost');
      prisma.weddings.create.mockRejectedValue(failure);

      await expect(service.create(input)).rejects.toBe(failure);
      expect(prisma.weddings.create).toHaveBeenCalledTimes(1);
    });

    it('keeps the title inside the database column', async () => {
      const longName = 'Ab'.repeat(75);

      await service.create({ ...input, groomName: longName, brideName: longName });

      expect(prisma.weddings.create.mock.calls[0][0].data.title).toHaveLength(200);
    });
  });

  describe('create with the rest of the site', () => {
    const melse = {
      type: 'melse' as const,
      name: 'Melse',
      date: '2027-01-10',
      startTime: '12:00',
      endTime: '17:00',
      venueName: 'Family home',
      venueAddress: 'Bole, Addis Ababa',
      dressCode: 'Habesha kemis',
      note: 'Lunch is served at one.',
    };
    const photoUrl = '/media/1f5fba4f-2f37-4a03-aa60-4da58158c72e.jpg';

    beforeEach(() => {
      prisma.weddings.create.mockResolvedValue(weddingRow());
      photos.sizeOf.mockResolvedValue(2048);
    });

    it('stores the celebrations besides the ceremony beside it, in the wedding’s time zone', async () => {
      await service.create({ ...input, events: [melse] });

      const events = prisma.weddings.create.mock.calls[0][0].data.wedding_events.create;
      expect(events).toHaveLength(2);
      expect(events[1]).toMatchObject({
        event_type: 'melse',
        event_name: 'Melse',
        // 12:00 in Addis Ababa is 09:00 UTC.
        start_at: new Date('2027-01-10T09:00:00.000Z'),
        end_at: new Date('2027-01-10T14:00:00.000Z'),
        venue_name: 'Family home',
        address: 'Bole, Addis Ababa',
        dress_code: 'Habesha kemis',
        description: 'Lunch is served at one.',
        is_public: true,
      });
    });

    it('returns every celebration in order, the ceremony included', async () => {
      prisma.weddings.create.mockResolvedValue(
        weddingRow({
          wedding_events: [
            ceremonyRow(),
            ceremonyRow({
              id: 'event-2',
              event_type: 'melse',
              event_name: 'Melse',
              dress_code: 'Habesha kemis',
            }),
          ],
        }),
      );

      const created = await service.create(input);

      expect(created.events.map((event) => [event.id, event.type, event.name])).toEqual([
        ['event-1', 'ceremony', 'Wedding Ceremony'],
        ['event-2', 'melse', 'Melse'],
      ]);
      expect(created.events[1]).toMatchObject({ dressCode: 'Habesha kemis' });
      // The ceremony stays the first ceremony by start time, whatever else is planned.
      expect(created.ceremony.startsAt).toBe('2027-01-09T07:00:00.000Z');
    });

    it('returns null when the wedding has celebrations but no ceremony', async () => {
      prisma.weddings.findFirst.mockResolvedValue(
        weddingRow({ wedding_events: [ceremonyRow({ event_type: 'melse' })] }),
      );

      await expect(service.findPublished('demo', 'abebe-aster-abc234')).resolves.toBeNull();
    });

    it('saves the rest of the site with the invitation page', async () => {
      const site: CeremonyInvitationSite = {
        ...DEFAULT_INVITATION_SITE,
        style: 'botanical',
        hashtag: 'AbebeAndAster',
        story: {
          title: null,
          intro: null,
          milestones: [{ date: '2019', title: 'We met', text: null }],
        },
      };

      await service.create({ ...input, site });

      expect(prisma.weddings.create.mock.calls[0][0].data.invitation_pages.create.content).toEqual({
        site,
      });
    });

    it('puts the gallery and the portraits in their own folders, so they are never taken for the couple’s photo', async () => {
      const row = weddingRow({
        design_assets: [
          {
            id: 'gallery-1',
            file_url: photoUrl,
            folder_id: 'folder-gallery',
            media_folders: { name: 'Gallery' },
          },
          { id: 'us', file_url: '/media/us.jpg', folder_id: null, media_folders: null },
        ],
      });
      prisma.weddings.create.mockResolvedValue(row);
      prisma.weddings.findUniqueOrThrow.mockResolvedValue(row);
      prisma.media_folders.create
        .mockResolvedValueOnce({ id: 'folder-gallery' })
        .mockResolvedValueOnce({ id: 'folder-portraits' });

      const created = await service.create({
        ...input,
        gallery: [{ url: photoUrl }],
        site: {
          ...DEFAULT_INVITATION_SITE,
          groom: { photoUrl, parents: null, about: null },
        },
      });

      const folders = prisma.media_folders.create.mock.calls.map(([query]) => query.data);
      expect(folders).toEqual([
        { wedding_id: 'wedding-1', name: 'Gallery' },
        { wedding_id: 'wedding-1', name: 'Portraits' },
      ]);
      const recorded = prisma.design_assets.createMany.mock.calls.map(([query]) => query.data[0]);
      expect(recorded).toEqual([
        {
          file_name: '1f5fba4f-2f37-4a03-aa60-4da58158c72e.jpg',
          file_url: photoUrl,
          file_type: 'image/jpeg',
          file_size: 2048,
          wedding_id: 'wedding-1',
          folder_id: 'folder-gallery',
        },
        expect.objectContaining({ folder_id: 'folder-portraits' }),
      ]);
      // The wedding is read again after its folders, so the answer shows them.
      expect(prisma.weddings.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'wedding-1' },
        select: WEDDING_SELECT,
      });
      expect(created.gallery).toEqual([{ id: 'gallery-1', url: photoUrl }]);
      expect(created.photoUrl).toBe('/media/us.jpg');
    });

    it('keeps the order of the gallery with the invitation page', async () => {
      prisma.weddings.create.mockResolvedValue(weddingRow());
      prisma.weddings.findUniqueOrThrow.mockResolvedValue(weddingRow());
      prisma.media_folders.create.mockResolvedValue({ id: 'folder-gallery' });
      const second = '/media/2f5fba4f-2f37-4a03-aa60-4da58158c72e.jpg';

      await service.create({ ...input, gallery: [{ url: photoUrl }, { url: second }] });

      expect(
        prisma.weddings.create.mock.calls[0][0].data.invitation_pages.create.content,
      ).toMatchObject({ gallery: [photoUrl, second] });
    });

    it('refuses a photo address the API never saved, before writing anything', async () => {
      photos.sizeOf.mockResolvedValue(null);

      await expect(
        service.create({ ...input, gallery: [{ url: photoUrl }] }),
      ).rejects.toMatchObject({
        status: 400,
        response: {
          errors: [{ path: 'gallery.0.url', message: 'Choose a photo that was uploaded' }],
        },
      });
      expect(photos.save).not.toHaveBeenCalled();
      expect(prisma.weddings.create).not.toHaveBeenCalled();
    });
  });

  describe('create with a photo', () => {
    beforeEach(() => {
      prisma.weddings.create.mockResolvedValue(weddingRow());
    });

    it('saves the photo and records it in the same write as the wedding', async () => {
      await service.create(input, uploadedPhoto);

      expect(photos.save).toHaveBeenCalledTimes(1);
      expect(photos.save.mock.calls[0][0]).toMatchObject({
        contentType: 'image/jpeg',
        extension: 'jpg',
        fileName: 'us.jpg',
      });
      expect(prisma.weddings.create.mock.calls[0][0].data.design_assets.create).toEqual({
        file_name: 'us.jpg',
        file_url: '/media/saved.jpg',
        file_type: 'image/jpeg',
        file_size: 6,
      });
    });

    it('records nothing when no photo is sent', async () => {
      await service.create(input);

      expect(photos.save).not.toHaveBeenCalled();
      expect(prisma.weddings.create.mock.calls[0][0].data.design_assets).toBeUndefined();
    });

    it('refuses a file that is not an image, before writing anything', async () => {
      const attempt = service.create(input, {
        buffer: Buffer.from('<html>'),
        originalname: 'photo.jpg',
      });

      await expect(attempt).rejects.toMatchObject({
        status: 400,
        response: {
          message: 'Validation failed',
          errors: [{ path: 'photo', message: 'The photo must be a JPEG, PNG or WebP image' }],
        },
      });
      expect(photos.save).not.toHaveBeenCalled();
      expect(organizations.ensureDemoOrganization).not.toHaveBeenCalled();
      expect(prisma.weddings.create).not.toHaveBeenCalled();
    });

    it('removes the photo again when the wedding cannot be created', async () => {
      prisma.weddings.create.mockRejectedValue(new Error('connection lost'));

      await expect(service.create(input, uploadedPhoto)).rejects.toThrow('connection lost');

      expect(photos.discard).toHaveBeenCalledWith(savedPhoto);
    });

    it('keeps the photo while a new link is drawn for the wedding', async () => {
      prisma.weddings.create.mockRejectedValueOnce(slugAlreadyTaken());

      await service.create(input, uploadedPhoto);

      expect(photos.save).toHaveBeenCalledTimes(1);
      expect(photos.discard).not.toHaveBeenCalled();
      const links = prisma.weddings.create.mock.calls.map(
        ([query]) => query.data.design_assets.create.file_url,
      );
      expect(links).toEqual(['/media/saved.jpg', '/media/saved.jpg']);
    });

    it('stops, without touching the database, when the photo cannot be saved', async () => {
      photos.save.mockRejectedValue(
        new InternalServerErrorException('The photo could not be saved'),
      );

      await expect(service.create(input, uploadedPhoto)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );

      expect(prisma.weddings.create).not.toHaveBeenCalled();
      expect(photos.discard).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('returns nothing, and creates nothing, while the demo organization does not exist', async () => {
      organizations.findDemo.mockResolvedValue(null);

      await expect(service.list()).resolves.toEqual([]);
      expect(prisma.weddings.findMany).not.toHaveBeenCalled();
      expect(organizations.ensureDemoOrganization).not.toHaveBeenCalled();
    });

    it('returns published invitations that have a ceremony, newest first', async () => {
      organizations.findDemo.mockResolvedValue(demoOrganization);
      prisma.weddings.findMany.mockResolvedValue([
        weddingRow({ id: 'newer', design_assets: [{ file_url: '/media/newer.jpg' }] }),
        weddingRow({ id: 'no-ceremony', wedding_events: [] }),
        weddingRow({ id: 'older' }),
      ]);

      const invitations = await service.list();

      expect(invitations.map((invitation) => invitation.id)).toEqual(['newer', 'older']);
      expect(invitations.map((invitation) => invitation.photoUrl)).toEqual([
        '/media/newer.jpg',
        null,
      ]);
      const query = prisma.weddings.findMany.mock.calls[0][0];
      expect(query.orderBy).toEqual({ created_at: 'desc' });
      expect(query.where).toMatchObject({
        status: 'published',
        deleted_at: null,
        organization_id: 'org-1',
      });
    });
  });

  describe('findPublished', () => {
    it('returns null when no published wedding has that slug', async () => {
      prisma.weddings.findFirst.mockResolvedValue(null);

      await expect(service.findPublished('demo', 'unknown')).resolves.toBeNull();
      expect(prisma.weddings.findFirst.mock.calls[0][0].where).toMatchObject({
        slug: 'unknown',
        status: 'published',
        deleted_at: null,
        organizations: { slug: 'demo', deleted_at: null },
      });
    });

    it('returns the invitation, belonging to the organization in the link', async () => {
      prisma.weddings.findFirst.mockResolvedValue(weddingRow());

      const invitation = await service.findPublished('demo', 'abebe-aster-abc234');

      expect(invitation).toMatchObject({ id: 'wedding-1', organizationSlug: 'demo' });
    });

    it('shows the gallery in the order the couple put it', async () => {
      const galleryPhoto = (id: string, file_url: string) => ({
        id,
        file_url,
        folder_id: 'folder-gallery',
        media_folders: { name: 'Gallery' },
      });
      // The records come newest first, and photos added together share a time: no order of the couple's.
      const photos = [
        galleryPhoto('c', '/media/c.jpg'),
        galleryPhoto('b', '/media/b.jpg'),
        galleryPhoto('a', '/media/a.jpg'),
      ];

      prisma.weddings.findFirst.mockResolvedValue(
        weddingRow({
          design_assets: photos,
          invitation_pages: [{ content: { gallery: ['/media/b.jpg', '/media/a.jpg'] } }],
        }),
      );
      const ordered = await service.findPublished('demo', 'abebe-aster-abc234');

      // The two named come first, in that order; the one the order does not name follows them.
      expect(ordered?.gallery).toEqual([
        { id: 'b', url: '/media/b.jpg' },
        { id: 'a', url: '/media/a.jpg' },
        { id: 'c', url: '/media/c.jpg' },
      ]);

      // A gallery saved before its order was kept is shown oldest first.
      prisma.weddings.findFirst.mockResolvedValue(weddingRow({ design_assets: photos }));
      const unordered = await service.findPublished('demo', 'abebe-aster-abc234');

      expect(unordered?.gallery.map((photo) => photo.url)).toEqual([
        '/media/a.jpg',
        '/media/b.jpg',
        '/media/c.jpg',
      ]);
    });

    it('returns null for a wedding that has no ceremony to show', async () => {
      prisma.weddings.findFirst.mockResolvedValue(weddingRow({ wedding_events: [] }));

      await expect(service.findPublished('demo', 'abebe-aster-abc234')).resolves.toBeNull();
    });
  });

  describe('update', () => {
    it('returns null when no matching published wedding or ceremony exists', async () => {
      prisma.weddings.findFirst.mockResolvedValue(null);

      await expect(service.update('demo', 'unknown', input)).resolves.toBeNull();
      expect(prisma.weddings.update).not.toHaveBeenCalled();
    });

    it('updates the wedding, ceremony and existing invitation page colors while keeping the slug', async () => {
      const nextColors = {
        preset: 'emerald-gold',
        cardColor: '#0f3d2e',
        accentColor: '#d4af37',
        textColor: '#f8f4e8',
      };
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1' }],
      });
      prisma.weddings.update.mockResolvedValue(
        weddingRow({
          groom_name: 'Kebede',
          title: 'Kebede & Aster',
          invitation_pages: [{ custom_css_tokens: nextColors }],
        }),
      );

      const updated = await service.update('demo', 'abebe-aster-abc234', {
        ...input,
        groomName: 'Kebede',
        colors: nextColors,
      });

      expect(templates.ensureDefaultVersion).not.toHaveBeenCalled();
      expect(prisma.weddings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'wedding-1' },
          data: expect.objectContaining({
            title: 'Kebede & Aster',
            groom_name: 'Kebede',
            wedding_events: {
              update: {
                where: { id: 'event-1' },
                data: expect.objectContaining({ venue_name: 'St. Mary Church' }),
              },
            },
            invitation_pages: {
              update: {
                where: { id: 'page-1' },
                data: expect.objectContaining({
                  title: 'Kebede & Aster',
                  custom_css_tokens: nextColors,
                }),
              },
            },
          }),
        }),
      );
      expect(updated?.colors).toEqual(nextColors);
      expect(updated?.groomName).toBe('Kebede');
    });

    it('creates an invitation_pages row when updating an older wedding that lacked one', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());

      await service.update('demo', 'abebe-aster-abc234', input);

      expect(templates.ensureDefaultVersion).toHaveBeenCalledTimes(1);
      expect(prisma.weddings.update.mock.calls[0][0].data.invitation_pages.create).toMatchObject({
        template_version_id: 'ver-1',
        custom_css_tokens: DEFAULT_INVITATION_COLORS,
        status: 'published',
      });
    });

    it('replaces the couple photo when a new photo is uploaded, and discards it on failure', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1' }],
      });
      prisma.weddings.update.mockRejectedValueOnce(new Error('connection lost'));

      await expect(
        service.update('demo', 'abebe-aster-abc234', input, uploadedPhoto),
      ).rejects.toThrow('connection lost');
      expect(photos.discard).toHaveBeenCalledWith(savedPhoto);
    });

    it('soft-deletes existing photos when removePhoto is true', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1' }],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());

      await service.update('demo', 'abebe-aster-abc234', { ...input, removePhoto: true });

      expect(prisma.weddings.update.mock.calls[0][0].data.design_assets).toMatchObject({
        updateMany: {
          where: { deleted_at: null, folder_id: null, file_type: { startsWith: 'image/' } },
        },
      });
    });

    it('leaves the celebrations, the gallery and the rest of the site alone when the request leaves them out', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1' }],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());

      await service.update('demo', 'abebe-aster-abc234', input);

      expect(prisma.wedding_events.findMany).not.toHaveBeenCalled();
      expect(prisma.media_folders.findFirst).not.toHaveBeenCalled();
      expect(prisma.weddings.findUniqueOrThrow).not.toHaveBeenCalled();
    });

    it('changes the celebrations that stay, adds the new ones and removes the rest', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1' }],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());
      prisma.weddings.findUniqueOrThrow.mockResolvedValue(weddingRow());
      prisma.wedding_events.findMany.mockResolvedValue([{ id: 'melse-1' }, { id: 'party-1' }]);

      await service.update('demo', 'abebe-aster-abc234', {
        ...input,
        events: [
          {
            id: 'melse-1',
            type: 'melse',
            name: 'Melse',
            date: '2027-01-10',
            startTime: '13:00',
          },
          // An id that is not one of this wedding's events names nothing: the event is added.
          {
            id: 'someone-elses',
            type: 'reception',
            name: 'Reception',
            date: '2027-01-09',
            startTime: '16:00',
          },
        ],
      });

      expect(prisma.wedding_events.update).toHaveBeenCalledTimes(1);
      expect(prisma.wedding_events.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'melse-1' },
          data: expect.objectContaining({ start_at: new Date('2027-01-10T10:00:00.000Z') }),
        }),
      );
      expect(prisma.wedding_events.create).toHaveBeenCalledTimes(1);
      expect(prisma.wedding_events.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ wedding_id: 'wedding-1' }) }),
      );
      expect(prisma.wedding_events.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['party-1'] } },
        data: { deleted_at: expect.any(Date) },
      });
      // Everything ran inside one transaction, and the answer was read after it.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.weddings.findUniqueOrThrow).toHaveBeenCalledTimes(1);
    });

    it('brings the gallery in line with the saved list', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1' }],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());
      prisma.weddings.findUniqueOrThrow.mockResolvedValue(weddingRow());
      prisma.media_folders.findFirst.mockResolvedValue({ id: 'folder-gallery' });
      prisma.design_assets.findMany.mockResolvedValue([
        { id: 'kept', file_url: '/media/kept.jpg' },
        { id: 'gone', file_url: '/media/gone.jpg' },
      ]);
      photos.sizeOf.mockResolvedValue(10);

      await service.update('demo', 'abebe-aster-abc234', {
        ...input,
        gallery: [{ url: '/media/kept.jpg' }, { url: '/media/new.jpg' }],
      });

      expect(prisma.design_assets.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['gone'] } },
        data: { deleted_at: expect.any(Date) },
      });
      expect(prisma.design_assets.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            file_url: '/media/new.jpg',
            wedding_id: 'wedding-1',
            folder_id: 'folder-gallery',
          }),
        ],
      });
    });

    it('saves the order of the gallery with the invitation page, and keeps it when the gallery is left out', async () => {
      const pageWith = (gallery: string[]) => ({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [{ id: 'page-1', content: { gallery } }],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());
      prisma.weddings.findUniqueOrThrow.mockResolvedValue(weddingRow());
      prisma.media_folders.findFirst.mockResolvedValue({ id: 'folder-gallery' });
      prisma.design_assets.findMany.mockResolvedValue([
        { id: 'kept', file_url: '/media/kept.jpg' },
        { id: 'new', file_url: '/media/new.jpg' },
      ]);
      photos.sizeOf.mockResolvedValue(10);
      const savedOrder = (call: number) =>
        prisma.weddings.update.mock.calls[call][0].data.invitation_pages.update.data.content;

      // The other way round from what was saved.
      prisma.weddings.findFirst.mockResolvedValue(pageWith(['/media/kept.jpg', '/media/new.jpg']));
      await service.update('demo', 'abebe-aster-abc234', {
        ...input,
        gallery: [{ url: '/media/new.jpg' }, { url: '/media/kept.jpg' }],
      });
      expect(savedOrder(0)).toMatchObject({ gallery: ['/media/new.jpg', '/media/kept.jpg'] });

      // A request that leaves the gallery out leaves its order as it was.
      prisma.weddings.findFirst.mockResolvedValue(pageWith(['/media/new.jpg', '/media/kept.jpg']));
      await service.update('demo', 'abebe-aster-abc234', input);
      expect(savedOrder(1)).toMatchObject({ gallery: ['/media/new.jpg', '/media/kept.jpg'] });
    });

    it('saves the rest of the site over what was there, keeping the music beside it', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        wedding_events: [{ id: 'event-1' }],
        invitation_pages: [
          {
            id: 'page-1',
            content: { music: { preset: 'classic-harp', title: 'Harp', url: null } },
          },
        ],
      });
      prisma.weddings.update.mockResolvedValue(weddingRow());
      prisma.weddings.findUniqueOrThrow.mockResolvedValue(weddingRow());

      await service.update('demo', 'abebe-aster-abc234', {
        ...input,
        site: { ...DEFAULT_INVITATION_SITE, hashtag: 'AsterAbebe' },
      });

      expect(
        prisma.weddings.update.mock.calls[0][0].data.invitation_pages.update.data.content,
      ).toMatchObject({
        music: { preset: 'classic-harp' },
        site: expect.objectContaining({ hashtag: 'AsterAbebe' }),
      });
    });
  });

  describe('uploadPhoto', () => {
    it('saves a photo and says where it can be reached, recording nothing yet', async () => {
      photos.save.mockResolvedValue({ fileName: 'saved.jpg', url: '/media/saved.jpg' });

      await expect(service.uploadPhoto(uploadedPhoto)).resolves.toEqual({
        url: '/media/saved.jpg',
      });
      expect(prisma.weddings.create).not.toHaveBeenCalled();
    });

    it('refuses a file that is not an image', async () => {
      await expect(
        service.uploadPhoto({ buffer: Buffer.from('<html>'), originalname: 'photo.jpg' }),
      ).rejects.toMatchObject({ status: 400 });
      expect(photos.save).not.toHaveBeenCalled();
    });

    it('says which field is missing when no photo is sent', async () => {
      await expect(service.uploadPhoto(undefined)).rejects.toMatchObject({
        status: 400,
        response: { errors: [{ path: 'photo', message: 'Please choose a photo to upload' }] },
      });
    });
  });

  describe('submitRsvp', () => {
    // An id the way the database gives its rows: the reply keeps only ids of that shape.
    const melseId = '6f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e5';
    const rsvp = {
      guestName: 'Dawit Bekele',
      attendance: 'attending' as const,
      partySize: 2,
      eventIds: [],
    };

    /** A published wedding whose invitation takes replies, with the deadline its couple named. */
    function weddingTakingReplies(rsvp: { enabled?: boolean; deadline?: string | null } = {}) {
      return {
        id: 'wedding-1',
        timezone: 'Africa/Addis_Ababa',
        invitation_pages: [
          { content: { site: { rsvp: { enabled: true, deadline: null, note: null, ...rsvp } } } },
        ],
      };
    }

    beforeEach(() => {
      prisma.weddings.findFirst.mockResolvedValue(weddingTakingReplies());
      prisma.invitations.findUnique.mockResolvedValue(null);
      prisma.invitations.create.mockResolvedValue({ id: 'invitation-1' });
    });

    it('returns null when there is no such invitation, and writes nothing', async () => {
      prisma.weddings.findFirst.mockResolvedValue(null);

      await expect(service.submitRsvp('demo', 'unknown', rsvp)).resolves.toBeNull();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses, and writes nothing, when the couple takes no replies', async () => {
      prisma.weddings.findFirst.mockResolvedValue(weddingTakingReplies({ enabled: false }));

      await expect(service.submitRsvp('demo', 'abebe-aster-abc234', rsvp)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses a reply to an invitation saved before the site existed, which takes none', async () => {
      prisma.weddings.findFirst.mockResolvedValue({
        id: 'wedding-1',
        timezone: 'Africa/Addis_Ababa',
        invitation_pages: [{ content: { music: null } }],
      });

      await expect(service.submitRsvp('demo', 'abebe-aster-abc234', rsvp)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses once the day the couple named is over where they are', async () => {
      prisma.weddings.findFirst.mockResolvedValue(weddingTakingReplies({ deadline: '2020-01-01' }));

      await expect(service.submitRsvp('demo', 'abebe-aster-abc234', rsvp)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('takes replies until the day of the deadline itself is over', async () => {
      // A deadline far ahead, so the test holds whatever day it runs on.
      prisma.weddings.findFirst.mockResolvedValue(weddingTakingReplies({ deadline: '2100-01-01' }));

      await expect(service.submitRsvp('demo', 'abebe-aster-abc234', rsvp)).resolves.toEqual(
        expect.objectContaining({ invitationId: 'invitation-1', partySize: 2 }),
      );
    });

    it('puts a new guest on the list, with an invitation, and records their answer for the whole wedding', async () => {
      await expect(service.submitRsvp('demo', 'abebe-aster-abc234', rsvp)).resolves.toEqual({
        invitationId: 'invitation-1',
        attendance: 'attending',
        partySize: 2,
        eventIds: [],
        respondedAt: expect.any(String),
      });

      const { data } = prisma.invitations.create.mock.calls[0][0];
      expect(data).toMatchObject({
        invitation_code: expect.stringMatching(/^[0-9a-f]{24}$/),
        delivery_channel: 'link',
        delivery_status: 'pending',
        max_party_size: 2,
        status: 'active',
        weddings: { connect: { id: 'wedding-1' } },
        guests: {
          create: {
            weddings: { connect: { id: 'wedding-1' } },
            full_name: 'Dawit Bekele',
            email: null,
            phone: null,
            guest_category: 'rsvp',
          },
        },
      });
      // No answer was given before, so one is recorded.
      expect(prisma.rsvp_responses.findFirst).toHaveBeenCalledWith({
        where: { invitation_id: 'invitation-1', event_id: null },
        select: { id: true },
      });
      expect(prisma.rsvp_responses.create).toHaveBeenCalledWith({
        data: {
          invitation_id: 'invitation-1',
          event_id: null,
          attendance_status: 'attending',
          party_size: 2,
          guest_message: null,
          responded_at: expect.any(Date),
          updated_at: expect.any(Date),
        },
      });
    });

    it('keeps the entry of a guest who answers again with the same email', async () => {
      prisma.invitations.findFirst.mockResolvedValue({ id: 'invitation-1' });

      await service.submitRsvp('demo', 'abebe-aster-abc234', {
        ...rsvp,
        email: 'Dawit@Example.com',
        attendance: 'declined',
      });

      expect(prisma.invitations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            wedding_id: 'wedding-1',
            status: 'active',
            guests: { deleted_at: null, OR: [{ email: 'dawit@example.com' }] },
          }),
        }),
      );
      expect(prisma.invitations.create).not.toHaveBeenCalled();
      // A guest who cannot come takes no seats.
      expect(prisma.rsvp_responses.create.mock.calls[0][0].data).toEqual(
        expect.objectContaining({ attendance_status: 'declined', party_size: 0 }),
      );
    });

    it('changes the answer a guest gave before, instead of adding one beside it', async () => {
      prisma.invitations.findFirst.mockResolvedValue({ id: 'invitation-1' });
      prisma.rsvp_responses.findFirst.mockResolvedValue({ id: 'response-1' });

      await service.submitRsvp('demo', 'abebe-aster-abc234', {
        ...rsvp,
        email: 'dawit@example.com',
        attendance: 'maybe',
        partySize: 3,
      });

      // The database keeps one answer per invitation and celebration, so the one there is changed.
      expect(prisma.rsvp_responses.update).toHaveBeenCalledWith({
        where: { id: 'response-1' },
        data: expect.objectContaining({ attendance_status: 'maybe', party_size: 3 }),
      });
      expect(prisma.rsvp_responses.create).not.toHaveBeenCalled();
    });

    it('records one answer per chosen event, and only for events of this wedding', async () => {
      prisma.wedding_events.findMany.mockResolvedValue([{ id: melseId }]);
      const someoneElses = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

      const receipt = await service.submitRsvp('demo', 'abebe-aster-abc234', {
        ...rsvp,
        eventIds: [melseId, someoneElses],
        message: 'Looking forward to it!',
      });

      expect(prisma.wedding_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { in: [melseId, someoneElses] },
            wedding_id: 'wedding-1',
          }),
        }),
      );
      expect(receipt?.eventIds).toEqual([melseId]);
      expect(prisma.rsvp_responses.create.mock.calls[0][0].data).toEqual(
        expect.objectContaining({ event_id: melseId, guest_message: 'Looking forward to it!' }),
      );
    });

    it('drops an id that is not shaped like one before asking the database, which would refuse it', async () => {
      prisma.wedding_events.findMany.mockResolvedValue([{ id: melseId }]);

      const receipt = await service.submitRsvp('demo', 'abebe-aster-abc234', {
        ...rsvp,
        eventIds: ['not-an-id', melseId],
      });

      expect(prisma.wedding_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { in: [melseId] } }),
        }),
      );
      expect(receipt?.eventIds).toEqual([melseId]);
    });

    it('draws another code when the first one is already taken', async () => {
      prisma.invitations.findUnique
        .mockResolvedValueOnce({ id: 'other' })
        .mockResolvedValueOnce(null);

      await service.submitRsvp('demo', 'abebe-aster-abc234', rsvp);

      const codes = prisma.invitations.findUnique.mock.calls.map(
        ([query]) => query.where.invitation_code,
      );
      expect(codes).toHaveLength(2);
      expect(codes[0]).not.toBe(codes[1]);
    });
  });
});
