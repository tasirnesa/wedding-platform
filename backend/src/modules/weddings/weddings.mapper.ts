import { Prisma } from '@prisma/client';
import {
  ceremonyMusicSchema,
  DEFAULT_INVITATION_COLORS,
  invitationColorsSchema,
  invitationSiteSchema,
  resolveVenueMapsLink,
  type CeremonyEvent,
  type CeremonyInvitation,
  type CeremonyInvitationSite,
  type CeremonyMusic,
  type CeremonyPhoto,
  type InvitationCardColors,
  type SupportedLocale,
} from '@wedora/shared';

export const CEREMONY_EVENT_TYPE = 'ceremony';

/** One of the statuses the weddings table allows. */
export const PUBLISHED = 'published';

/** The name stored for the ceremony event, in the language the couple is writing in. */
export const CEREMONY_NAME: Record<SupportedLocale, string> = {
  en: 'Wedding Ceremony',
  am: 'የሰርግ ሥርዓት',
  om: "Ayyaana Gaa'elaa",
};

/**
 * The media folders that hold the photos of the invitation site. The couple's own photo is the
 * one that is in no folder; a photo in any folder is never taken for it.
 */
export const GALLERY_FOLDER = 'Gallery';
export const PORTRAITS_FOLDER = 'Portraits';

/** Every part of the wedding programme that guests may see, in the order they happen. */
const EVENTS_SELECT = {
  where: { is_public: true, deleted_at: null },
  select: {
    id: true,
    event_type: true,
    event_name: true,
    start_at: true,
    end_at: true,
    venue_name: true,
    address: true,
    maps_url: true,
    latitude: true,
    longitude: true,
    dress_code: true,
    description: true,
  },
  orderBy: { start_at: 'asc' as const },
};

/** The wedding's photos that have not been removed, newest first. */
const DESIGN_ASSETS_SELECT = {
  where: { deleted_at: null, file_type: { startsWith: 'image/' } },
  orderBy: [{ created_at: 'desc' as const }, { id: 'desc' as const }],
  select: {
    id: true,
    file_url: true,
    folder_id: true,
    media_folders: { select: { name: true } },
  },
};

/** The invitation card's stored CSS color tokens and content (such as background music). */
const INVITATION_PAGE_SELECT = {
  where: { deleted_at: null },
  orderBy: { created_at: 'desc' as const },
  take: 1,
  select: { custom_css_tokens: true, content: true },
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
  wedding_events: EVENTS_SELECT,
  design_assets: DESIGN_ASSETS_SELECT,
  invitation_pages: INVITATION_PAGE_SELECT,
} satisfies Prisma.weddingsSelect;

/** Only weddings that guests may see. */
export const PUBLISHED_WEDDING_WHERE = {
  status: PUBLISHED,
  deleted_at: null,
} satisfies Prisma.weddingsWhereInput;

type WeddingRow = Prisma.weddingsGetPayload<{ select: typeof WEDDING_SELECT }>;
type EventRow = WeddingRow['wedding_events'][number];

export { INVITATION_PAGE_SELECT, WEDDING_SELECT };
export type { EventRow, WeddingRow };

/**
 * The ceremony of a wedding's events: the first one, by start time, that is a ceremony.
 * The same choice the invitation was built on before other events could be added.
 */
export function pickCeremony(events: WeddingRow['wedding_events']): EventRow | undefined {
  return events.find((event) => event.event_type === CEREMONY_EVENT_TYPE);
}

function readColors(tokens: unknown): InvitationCardColors {
  const parsed = invitationColorsSchema.safeParse(tokens);
  return parsed.success ? parsed.data : DEFAULT_INVITATION_COLORS;
}

function readMusic(content: unknown): CeremonyMusic | null {
  if (!content || typeof content !== 'object' || content === null) {
    return null;
  }
  const rawMusic = (content as { music?: unknown }).music;
  const parsed = ceremonyMusicSchema.safeParse(rawMusic);
  if (!parsed.success) {
    return null;
  }
  if (!parsed.data.preset && !parsed.data.url) {
    return null;
  }
  return parsed.data;
}

/** The rest of the invitation site, when valid content was saved for it. */
export function readSite(content: unknown): CeremonyInvitationSite | undefined {
  if (!content || typeof content !== 'object' || content === null) {
    return undefined;
  }
  const parsed = invitationSiteSchema.safeParse((content as { site?: unknown }).site);
  return parsed.success ? parsed.data : undefined;
}

/** The order the couple put the gallery in, when it was saved with the invitation. */
function readGalleryOrder(content: unknown): string[] | undefined {
  if (!content || typeof content !== 'object' || content === null) {
    return undefined;
  }
  const order = (content as { gallery?: unknown }).gallery;
  return Array.isArray(order) && order.every((url) => typeof url === 'string') ? order : undefined;
}

type AssetRow = WeddingRow['design_assets'][number];

/**
 * The photos of the gallery in the order the couple put them. The photos' own records carry no
 * order, so it is kept with the invitation's content. A photo the order does not name, such as
 * one added before the order was kept, follows the others, oldest first.
 */
export function inGalleryOrder(assets: AssetRow[], order?: string[]): CeremonyPhoto[] {
  const photo = (asset: AssetRow): CeremonyPhoto => ({ id: asset.id, url: asset.file_url });
  // The records come newest first.
  const oldestFirst = assets.slice().reverse();
  if (!order) {
    return oldestFirst.map(photo);
  }
  const byUrl = new Map(assets.map((asset) => [asset.file_url, asset]));
  const named = new Set(order);
  return [
    ...order.flatMap((url) => {
      const asset = byUrl.get(url);
      return asset ? [photo(asset)] : [];
    }),
    ...oldestFirst.filter((asset) => !named.has(asset.file_url)).map(photo),
  ];
}

/** Shapes an event row as the API returns it. */
function toEvent(event: EventRow): CeremonyEvent {
  return {
    id: event.id,
    type: event.event_type as CeremonyEvent['type'],
    name: event.event_name,
    startsAt: event.start_at.toISOString(),
    endsAt: event.end_at ? event.end_at.toISOString() : null,
    venueName: event.venue_name,
    venueAddress: event.address,
    mapsUrl: resolveVenueMapsLink({
      mapsUrl: event.maps_url,
      venueName: event.venue_name,
      venueAddress: event.address,
    }),
    latitude: event.latitude != null ? Number(event.latitude) : null,
    longitude: event.longitude != null ? Number(event.longitude) : null,
    dressCode: event.dress_code,
    note: event.description,
  };
}

/**
 * Shapes a database row as the API returns it. Returns null when the wedding has no ceremony.
 * The ceremony must be one of the wedding's events; `pickCeremony` finds it.
 */
export function toInvitation(
  wedding: WeddingRow,
  ceremony: EventRow | undefined,
  organizationSlug: string,
): CeremonyInvitation | null {
  if (!ceremony) {
    return null;
  }
  const page = wedding.invitation_pages?.[0];
  const music = readMusic((page as { content?: unknown } | undefined)?.content);
  const site = readSite(page?.content);

  const gallery = inGalleryOrder(
    wedding.design_assets.filter((asset) => asset.media_folders?.name === GALLERY_FOLDER),
    readGalleryOrder(page?.content),
  );

  return {
    id: wedding.id,
    organizationSlug,
    slug: wedding.slug,
    title: wedding.title,
    groomName: wedding.groom_name ?? '',
    brideName: wedding.bride_name ?? '',
    photoUrl: wedding.design_assets.find((asset) => asset.folder_id == null)?.file_url ?? null,
    message: wedding.description,
    language: wedding.primary_language as SupportedLocale,
    timeZone: wedding.timezone,
    colors: readColors(page?.custom_css_tokens),
    ...(music ? { music } : {}),
    ceremony: {
      startsAt: ceremony.start_at.toISOString(),
      venueName: ceremony.venue_name ?? '',
      venueAddress: ceremony.address,
      mapsUrl: resolveVenueMapsLink({
        mapsUrl: ceremony.maps_url,
        venueName: ceremony.venue_name,
        venueAddress: ceremony.address,
      }),
      latitude: ceremony.latitude != null ? Number(ceremony.latitude) : null,
      longitude: ceremony.longitude != null ? Number(ceremony.longitude) : null,
    },
    events: wedding.wedding_events.map(toEvent),
    gallery,
    ...(site ? { site } : {}),
    createdAt: wedding.created_at.toISOString(),
  };
}
