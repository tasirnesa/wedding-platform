import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AuthUser,
  CheckInResult,
  CheckInVerification,
  GuestAttendanceStatus,
} from '@wedora/shared';
import { CHECK_IN_ACTION, CHECK_IN_ENTITY } from '../../common/constants/checkin';
import { PrismaService } from '../../prisma/prisma.service';

/** What one invitation row looks like when the door asks about it. */
const INVITATION_SELECT = {
  id: true,
  status: true,
  wedding_id: true,
  guests: {
    select: {
      full_name: true,
      guest_category: true,
      phone: true,
      email: true,
      deleted_at: true,
    },
  },
  weddings: { select: { title: true, groom_name: true, bride_name: true } },
} satisfies Prisma.invitationsSelect;

type InvitationRow = Prisma.invitationsGetPayload<{ select: typeof INVITATION_SELECT }>;

@Injectable()
export class CheckInService {
  constructor(private readonly prisma: PrismaService) {}

  /** What the door staff's scan of a code says: invited or not, and the guest's details. */
  async verify(rawCode: string, actor?: AuthUser): Promise<CheckInVerification> {
    const code = normalizeCode(rawCode);
    const row = code ? await this.loadInvitation(code) : null;
    if (!row || !isLive(row)) {
      return emptyVerification();
    }

    const reply = await this.latestReply(row.id);
    return {
      recognized: true,
      wedding: {
        title: row.weddings.title,
        groomName: row.weddings.groom_name,
        brideName: row.weddings.bride_name,
      },
      guest: {
        fullName: row.guests.full_name,
        category: row.guests.guest_category,
        partySizeAllowed: await this.partySizeAllowed(row.id),
        attendance: reply ? (reply.attendance_status as GuestAttendanceStatus) : null,
        respondedAt: reply?.responded_at.toISOString() ?? null,
        guestMessage: reply?.guest_message ?? null,
      },
      checkedInAt: (await this.existingArrival(row.id))?.toISOString() ?? null,
      contact: actor ? { phone: row.guests.phone, email: row.guests.email } : null,
    };
  }

  /** Marks the holder of a scanned code arrived; a second scan keeps the first time. */
  async checkIn(rawCode: string, actor?: AuthUser): Promise<CheckInResult> {
    const code = normalizeCode(rawCode);
    const row = code ? await this.loadInvitation(code) : null;
    if (!row || !isLive(row)) {
      return { recognized: false, checkedIn: false, alreadyCheckedIn: false, checkedInAt: null };
    }

    const existing = await this.existingArrival(row.id);
    if (existing) {
      return {
        recognized: true,
        checkedIn: false,
        alreadyCheckedIn: true,
        checkedInAt: existing.toISOString(),
      };
    }

    const arrival = await this.prisma.audit_logs.create({
      data: {
        action: CHECK_IN_ACTION,
        entity_type: CHECK_IN_ENTITY,
        entity_id: row.id,
        wedding_id: row.wedding_id,
        user_id: actor?.id ?? null,
      },
      select: { created_at: true },
    });
    return {
      recognized: true,
      checkedIn: true,
      alreadyCheckedIn: false,
      checkedInAt: arrival.created_at.toISOString(),
    };
  }

  private loadInvitation(code: string): Promise<InvitationRow | null> {
    return this.prisma.invitations.findUnique({
      where: { invitation_code: code },
      select: INVITATION_SELECT,
    });
  }

  /** The guest's own reply, whole-wedding answer first, otherwise their most recent one. */
  private async latestReply(invitationId: string) {
    const replies = await this.prisma.rsvp_responses.findMany({
      where: { invitation_id: invitationId },
      orderBy: { updated_at: 'desc' },
      select: {
        event_id: true,
        attendance_status: true,
        guest_message: true,
        responded_at: true,
      },
    });
    return replies.find((reply) => reply.event_id === null) ?? replies[0] ?? null;
  }

  private async partySizeAllowed(invitationId: string): Promise<number> {
    const invitation = await this.prisma.invitations.findUnique({
      where: { id: invitationId },
      select: { max_party_size: true },
    });
    return invitation?.max_party_size ?? 1;
  }

  private async existingArrival(invitationId: string): Promise<Date | null> {
    const arrival = await this.prisma.audit_logs.findFirst({
      where: { action: CHECK_IN_ACTION, entity_type: CHECK_IN_ENTITY, entity_id: invitationId },
      orderBy: { created_at: 'asc' },
      select: { created_at: true },
    });
    return arrival?.created_at ?? null;
  }
}

function normalizeCode(rawCode: string): string | null {
  const code = rawCode.trim().toLowerCase();
  return /^[0-9a-z-]{6,60}$/.test(code) ? code : null;
}

function isLive(row: InvitationRow): boolean {
  return row.status === 'active' && row.guests.deleted_at === null;
}

function emptyVerification(): CheckInVerification {
  return {
    recognized: false,
    wedding: null,
    guest: null,
    checkedInAt: null,
    contact: null,
  };
}
