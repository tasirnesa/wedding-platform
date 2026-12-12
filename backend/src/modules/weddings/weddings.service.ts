import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CeremonyInvitation, CreateCeremonyInvitationInput } from '@wedora/shared';
import { zonedTimeToUtc } from '../../common/utils/zoned-time';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationsService } from '../organizations/organizations.service';
import {
  CEREMONY_EVENT_TYPE,
  CEREMONY_NAME,
  PUBLISHED,
  PUBLISHED_WEDDING_WHERE,
  toInvitation,
  WEDDING_SELECT,
} from './weddings.mapper';
import { invitationSlug } from './weddings.slug';

/** The weddings.title column holds at most 200 characters. */
const MAX_TITLE_LENGTH = 200;
const MAX_LISTED_INVITATIONS = 50;
/** How often to draw a new slug when another wedding in the organization already has it. */
const SLUG_ATTEMPTS = 3;

@Injectable()
export class WeddingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
  ) {}

  /** Creates a published wedding together with its ceremony, and returns the live invitation. */
  async create(input: CreateCeremonyInvitationInput): Promise<CeremonyInvitation> {
    let startsAt: Date;
    try {
      startsAt = zonedTimeToUtc(input.ceremonyDate, input.ceremonyTime, input.timeZone);
    } catch (error) {
      throw new BadRequestException(
        error instanceof RangeError ? error.message : 'Invalid ceremony date or time',
      );
    }

    const organization = await this.organizations.ensureDemoOrganization();

    for (let attempt = 1; ; attempt += 1) {
      try {
        // One transaction: the wedding and its ceremony are created together or not at all.
        const wedding = await this.prisma.weddings.create({
          data: {
            organization_id: organization.id,
            slug: invitationSlug(input.groomName, input.brideName),
            title: truncate(`${input.groomName} & ${input.brideName}`, MAX_TITLE_LENGTH),
            groom_name: input.groomName,
            bride_name: input.brideName,
            description: input.message || null,
            wedding_date: new Date(`${input.ceremonyDate}T00:00:00Z`),
            calendar_type: 'gregorian',
            timezone: input.timeZone,
            primary_language: input.language,
            status: PUBLISHED,
            published_at: new Date(),
            wedding_events: {
              create: {
                event_name: CEREMONY_NAME[input.language],
                event_type: CEREMONY_EVENT_TYPE,
                start_at: startsAt,
                venue_name: input.venueName,
                address: input.venueAddress || null,
                is_public: true,
              },
            },
          },
          select: WEDDING_SELECT,
        });

        const invitation = toInvitation(wedding, wedding.wedding_events[0], organization.slug);
        if (!invitation) {
          throw new Error('A wedding created with a ceremony came back without one');
        }
        return invitation;
      } catch (error) {
        const slugAlreadyTaken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!slugAlreadyTaken || attempt >= SLUG_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  /** Invitations created so far, newest first. Reading never creates the demo organization. */
  async list(): Promise<CeremonyInvitation[]> {
    const organization = await this.organizations.findDemo();
    if (!organization) {
      return [];
    }

    const weddings = await this.prisma.weddings.findMany({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        organization_id: organization.id,
        wedding_events: { some: { event_type: CEREMONY_EVENT_TYPE, deleted_at: null } },
      },
      orderBy: { created_at: 'desc' },
      take: MAX_LISTED_INVITATIONS,
      select: WEDDING_SELECT,
    });
    return weddings.flatMap(
      (wedding) => toInvitation(wedding, wedding.wedding_events[0], organization.slug) ?? [],
    );
  }

  /** The public invitation for a published wedding, or null when there is nothing to show. */
  async findPublished(
    organizationSlug: string,
    weddingSlug: string,
  ): Promise<CeremonyInvitation | null> {
    const wedding = await this.prisma.weddings.findFirst({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: WEDDING_SELECT,
    });
    return wedding ? toInvitation(wedding, wedding.wedding_events[0], organizationSlug) : null;
  }
}

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? text.slice(0, maxLength) : text;
}
