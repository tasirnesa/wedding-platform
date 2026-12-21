import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { WeddingAccessRow } from '../weddings/weddings.access';

/** Everything the guest, report and admin read of one wedding needs. */
export interface WeddingContext extends WeddingAccessRow {
  id: string;
  title: string;
  groom_name: string | null;
  bride_name: string | null;
  status: string;
  wedding_events: { start_at: Date; venue_name: string | null }[];
}

/** Only the ceremony of the wedding, oldest first, as the report shows it. */
const CEREMONY_SELECT = {
  where: { event_type: 'ceremony', deleted_at: null },
  orderBy: { start_at: 'asc' as const },
  take: 1,
  select: { start_at: true, venue_name: true },
};

const CONTEXT_SELECT = {
  id: true,
  title: true,
  groom_name: true,
  bride_name: true,
  status: true,
  organizations: { select: { owner_user_id: true } },
  wedding_members: {
    where: { status: 'active' },
    select: { user_id: true, role: true },
  },
  wedding_events: CEREMONY_SELECT,
} satisfies Prisma.weddingsSelect;

/**
 * Loads a wedding by its public slugs together with the parts that decide access and the
 * ceremony, for the couple's own management of the wedding whatever its publish status is.
 */
export async function loadWeddingContext(
  prisma: PrismaService,
  organizationSlug: string,
  weddingSlug: string,
): Promise<WeddingContext> {
  const row = await prisma.weddings.findFirst({
    where: {
      slug: weddingSlug,
      deleted_at: null,
      organizations: { slug: organizationSlug, deleted_at: null },
    },
    select: CONTEXT_SELECT,
  });
  if (!row) {
    throw new NotFoundException('Wedding not found');
  }
  return row as WeddingContext;
}
