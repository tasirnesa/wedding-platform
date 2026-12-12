import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CreateCeremonyInvitationInput } from '@wedora/shared';
import { OrganizationsService } from '../../../../src/modules/organizations/organizations.service';
import { WeddingsService } from '../../../../src/modules/weddings/weddings.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

const demoOrganization = { id: 'org-1', slug: 'demo' };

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
    wedding_events: [
      {
        start_at: new Date('2027-01-09T07:00:00.000Z'),
        venue_name: 'St. Mary Church',
        address: 'Bole Road',
      },
    ],
    ...overrides,
  };
}

function slugAlreadyTaken() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  });
}

describe('WeddingsService', () => {
  let prisma: { weddings: { create: jest.Mock; findMany: jest.Mock; findFirst: jest.Mock } };
  let organizations: { ensureDemoOrganization: jest.Mock; findDemo: jest.Mock };
  let service: WeddingsService;

  beforeEach(() => {
    prisma = { weddings: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() } };
    organizations = { ensureDemoOrganization: jest.fn(), findDemo: jest.fn() };
    service = new WeddingsService(
      prisma as unknown as PrismaService,
      organizations as unknown as OrganizationsService,
    );
    organizations.ensureDemoOrganization.mockResolvedValue(demoOrganization);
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
        message: 'Welcome!',
        language: 'en',
        timeZone: 'Africa/Addis_Ababa',
        ceremony: {
          startsAt: '2027-01-09T07:00:00.000Z',
          venueName: 'St. Mary Church',
          venueAddress: 'Bole Road',
        },
        createdAt: '2026-12-12T10:00:00.000Z',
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
        weddingRow({ id: 'newer' }),
        weddingRow({ id: 'no-ceremony', wedding_events: [] }),
        weddingRow({ id: 'older' }),
      ]);

      const invitations = await service.list();

      expect(invitations.map((invitation) => invitation.id)).toEqual(['newer', 'older']);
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

    it('returns null for a wedding that has no ceremony to show', async () => {
      prisma.weddings.findFirst.mockResolvedValue(weddingRow({ wedding_events: [] }));

      await expect(service.findPublished('demo', 'abebe-aster-abc234')).resolves.toBeNull();
    });
  });
});
