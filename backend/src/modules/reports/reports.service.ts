import { Injectable } from '@nestjs/common';
import type { AuthUser, CeremonyGuestMessage, RsvpSummary, WeddingReport } from '@wedora/shared';
import { CHECK_IN_ACTION, CHECK_IN_ENTITY } from '../../common/constants/checkin';
import { PrismaService } from '../../prisma/prisma.service';
import { assertWeddingRole, resolveActorWeddingRole } from '../weddings/weddings.access';
import { GuestsService } from '../guests/guests.service';
import { loadWeddingContext, type WeddingContext } from '../guests/wedding-context';

/** The report of one wedding: the attendance picture, the list, the wishes, the arrivals. */
@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly guests: GuestsService,
  ) {}

  /** The couple's attendance counters, from invitations sent to replies received. */
  async rsvpSummary(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
  ): Promise<RsvpSummary> {
    const context = await this.requireReadAccess(organizationSlug, weddingSlug, actor);
    return this.summary(context.id);
  }

  /** The whole closing report of a wedding, as one document. */
  async weddingReport(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
  ): Promise<WeddingReport> {
    const context = await this.requireReadAccess(organizationSlug, weddingSlug, actor);
    const [guests, messages] = await Promise.all([
      this.guests.managedRows(context.id),
      this.weddingMessages(context.id),
    ]);
    return {
      wedding: {
        title: context.title,
        groomName: context.groom_name,
        brideName: context.bride_name,
        organizationSlug,
        slug: weddingSlug,
        ceremonyStartsAt: context.wedding_events[0]?.start_at.toISOString() ?? null,
        venueName: context.wedding_events[0]?.venue_name ?? null,
        status: context.status,
      },
      summary: await this.summary(context.id),
      guests,
      messages,
      generatedAt: new Date().toISOString(),
    };
  }

  /** The guest list as a spreadsheet the couple can keep or forward. */
  async guestsCsv(organizationSlug: string, weddingSlug: string, actor: AuthUser): Promise<string> {
    const context = await this.requireReadAccess(organizationSlug, weddingSlug, actor);
    const guests = await this.guests.managedRows(context.id);

    const header = [
      'Full name',
      'Group',
      'Category',
      'Allowed seats',
      'Attendance',
      'Reply seats',
      'Message',
      'Replied at',
      'Checked in at',
      'Invitation code',
    ];
    const lines = [header.join(',')];
    for (const guest of guests) {
      lines.push(
        [
          guest.fullName,
          guest.groupName ?? '',
          guest.category ?? '',
          String(guest.partySizeAllowed),
          guest.attendance ?? 'pending',
          guest.partySize === null ? '' : String(guest.partySize),
          guest.guestMessage ?? '',
          guest.respondedAt ?? '',
          guest.checkedInAt ?? '',
          guest.invitationCode ?? '',
        ]
          .map(csvCell)
          .join(','),
      );
    }
    return `${lines.join('\r\n')}\r\n`;
  }

  /** The counters of one wedding, without an access check; for the admin report views. */
  async summary(weddingId: string): Promise<RsvpSummary> {
    const invitations = await this.prisma.invitations.findMany({
      where: { wedding_id: weddingId, status: 'active', guests: { deleted_at: null } },
      select: { id: true },
    });
    const invitationIds = invitations.map((invitation) => invitation.id);
    const events = await this.prisma.wedding_events.findMany({
      where: { wedding_id: weddingId, deleted_at: null },
      orderBy: { start_at: 'asc' },
      select: { id: true, event_name: true },
    });

    const summary: RsvpSummary = {
      invited: invitationIds.length,
      attending: 0,
      attendingHeads: 0,
      declined: 0,
      maybe: 0,
      pending: invitationIds.length,
      checkedIn: 0,
      latestRespondedAt: null,
      perEvent: events.map((event) => ({
        eventId: event.id,
        name: event.event_name,
        attending: 0,
        declined: 0,
        maybe: 0,
      })),
    };
    if (invitationIds.length === 0) {
      return summary;
    }

    const replies = await this.prisma.rsvp_responses.findMany({
      where: { invitation_id: { in: invitationIds } },
      select: {
        invitation_id: true,
        event_id: true,
        attendance_status: true,
        party_size: true,
        responded_at: true,
        updated_at: true,
      },
    });
    const arrivals = await this.prisma.audit_logs.findMany({
      where: {
        action: CHECK_IN_ACTION,
        entity_type: CHECK_IN_ENTITY,
        entity_id: { in: invitationIds },
      },
      select: { entity_id: true, created_at: true },
    });

    // The answer that counts per invitation is the whole-wedding one; otherwise the latest.
    const answerByInvitation = new Map<
      string,
      { status: string; party_size: number; responded_at: Date; event_id: string | null }
    >();
    // Per celebration, only the invitation's latest reply for that celebration counts.
    const latestReplyByEvent = new Map<string, number>();
    for (const reply of replies) {
      if (reply.event_id) {
        const key = `${reply.event_id}:${reply.invitation_id}`;
        latestReplyByEvent.set(
          key,
          Math.max(latestReplyByEvent.get(key) ?? 0, reply.updated_at.getTime()),
        );
      }
      const existing = answerByInvitation.get(reply.invitation_id);
      const wins =
        !existing ||
        (reply.event_id === null && existing.event_id !== null) ||
        (Boolean(reply.event_id) === Boolean(existing.event_id) &&
          reply.updated_at.getTime() > existing.responded_at.getTime());
      if (wins) {
        answerByInvitation.set(reply.invitation_id, {
          status: reply.attendance_status,
          party_size: reply.party_size,
          responded_at: reply.responded_at,
          event_id: reply.event_id,
        });
      }
    }

    const arrivedInvitations = new Set(arrivals.map((row) => row.entity_id));
    let latest: Date | null = null;
    for (const [invitationId, answer] of answerByInvitation) {
      if (answer.status === 'attending') {
        summary.attending += 1;
        summary.attendingHeads += answer.party_size;
      } else if (answer.status === 'declined') {
        summary.declined += 1;
      } else if (answer.status === 'maybe') {
        summary.maybe += 1;
      }
      summary.pending -= 1;
      if (!latest || answer.responded_at > latest) {
        latest = answer.responded_at;
      }
      if (arrivedInvitations.has(invitationId)) {
        summary.checkedIn += 1;
      }
    }
    // Guests who arrived without ever answering still count as arrived.
    for (const id of arrivedInvitations) {
      if (id && !answerByInvitation.has(id)) {
        summary.checkedIn += 1;
      }
    }

    for (const reply of replies) {
      if (!reply.event_id) {
        continue;
      }
      const bucket = summary.perEvent.find((event) => event.eventId === reply.event_id);
      const counted =
        latestReplyByEvent.get(`${reply.event_id}:${reply.invitation_id}`) ===
        reply.updated_at.getTime();
      if (!bucket || !counted) {
        continue;
      }
      if (reply.attendance_status === 'attending') bucket.attending += 1;
      else if (reply.attendance_status === 'declined') bucket.declined += 1;
      else if (reply.attendance_status === 'maybe') bucket.maybe += 1;
    }

    summary.latestRespondedAt = latest ? latest.toISOString() : null;
    return summary;
  }

  /** The blessings and messages guests wrote on the invitation site. */
  async weddingMessages(weddingId: string): Promise<CeremonyGuestMessage[]> {
    const rows = await this.prisma.notifications.findMany({
      where: { wedding_id: weddingId, notification_type: 'guest_wish', channel: 'in_app' },
      orderBy: { created_at: 'desc' },
      take: 200,
      select: { id: true, title: true, message: true, created_at: true },
    });
    return rows.map((row) => ({
      id: row.id,
      guestName: row.title ?? 'Guest',
      message: row.message,
      createdAt: row.created_at.toISOString(),
    }));
  }

  private async requireReadAccess(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
  ): Promise<WeddingContext> {
    const context = await loadWeddingContext(this.prisma, organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor', 'viewer']);
    return context;
  }
}

/** csv quoting: wrap a cell in quotes when it holds a comma, a quote or a newline. */
function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
