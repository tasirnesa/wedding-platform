import { Prisma } from '@prisma/client';
import type { CeremonyInvitation, SupportedLocale } from '@wedora/shared';

export const CEREMONY_EVENT_TYPE = 'ceremony';

/** One of the statuses the weddings table allows. */
export const PUBLISHED = 'published';

/** The name stored for the ceremony event, in the language the couple is writing in. */
export const CEREMONY_NAME: Record<SupportedLocale, string> = {
  en: 'Wedding Ceremony',
  am: 'የሰርግ ሥርዓት',
};

const CEREMONY_SELECT = {
  where: { event_type: CEREMONY_EVENT_TYPE, is_public: true, deleted_at: null },
  select: { start_at: true, venue_name: true, address: true },
  orderBy: { start_at: 'asc' as const },
  take: 1,
};

/** Everything needed to show a wedding as a ceremony invitation. */
const WEDDING_SELECT = {
  id: true,
  slug: true,
  title: true,
  groom_name: true,
  bride_name: true,
  description: true,
  primary_language: true,
  timezone: true,
  created_at: true,
  wedding_events: CEREMONY_SELECT,
} satisfies Prisma.weddingsSelect;

/** Only weddings that guests may see. */
export const PUBLISHED_WEDDING_WHERE = {
  status: PUBLISHED,
  deleted_at: null,
} satisfies Prisma.weddingsWhereInput;

type WeddingRow = Prisma.weddingsGetPayload<{ select: typeof WEDDING_SELECT }>;
type CeremonyRow = WeddingRow['wedding_events'][number];

export { WEDDING_SELECT };
export type { CeremonyRow, WeddingRow };

/** Shapes a database row as the API returns it. Returns null when the wedding has no ceremony. */
export function toInvitation(
  wedding: WeddingRow,
  ceremony: CeremonyRow | undefined,
  organizationSlug: string,
): CeremonyInvitation | null {
  if (!ceremony) {
    return null;
  }
  return {
    id: wedding.id,
    organizationSlug,
    slug: wedding.slug,
    title: wedding.title,
    groomName: wedding.groom_name ?? '',
    brideName: wedding.bride_name ?? '',
    message: wedding.description,
    language: wedding.primary_language as SupportedLocale,
    timeZone: wedding.timezone,
    ceremony: {
      startsAt: ceremony.start_at.toISOString(),
      venueName: ceremony.venue_name ?? '',
      venueAddress: ceremony.address,
    },
    createdAt: wedding.created_at.toISOString(),
  };
}
