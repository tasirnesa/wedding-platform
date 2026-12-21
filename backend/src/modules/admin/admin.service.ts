import { Injectable } from '@nestjs/common';
import type { AdminOverview, AdminWeddingSummary } from '@wedora/shared';
import { CHECK_IN_ACTION, CHECK_IN_ENTITY } from '../../common/constants/checkin';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportsService } from '../reports/reports.service';

/** The platform as its admins see it: who uses it, what they run, and how guests answered. */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reports: ReportsService,
  ) {}

  /** Platform-wide counters for the admin console's reports view. */
  async overview(): Promise<AdminOverview> {
    const [
      usersTotal,
      suspendedUsers,
      adminCount,
      operatorCount,
      organizations,
      weddingsByStatus,
      guests,
      invitations,
      repliesByStatus,
      answeredInvitations,
      checkIns,
      guestMessages,
    ] = await Promise.all([
      this.prisma.users.count({ where: { deleted_at: null } }),
      this.prisma.users.count({ where: { deleted_at: null, status: 'suspended' } }),
      this.prisma.user_roles.count({
        where: { roles: { code: 'admin' }, users: { deleted_at: null } },
      }),
      this.prisma.user_roles.count({
        where: { roles: { code: 'operator' }, users: { deleted_at: null } },
      }),
      this.prisma.organizations.count({ where: { deleted_at: null } }),
      this.prisma.weddings.groupBy({
        by: ['status'],
        _count: { _all: true },
        where: { deleted_at: null },
      }),
      this.prisma.guests.count({ where: { deleted_at: null } }),
      this.prisma.invitations.count({ where: { status: 'active' } }),
      this.prisma.rsvp_responses.groupBy({
        by: ['attendance_status'],
        _count: { _all: true },
        where: { invitations: { status: 'active' } },
      }),
      this.prisma.rsvp_responses.groupBy({
        by: ['invitation_id'],
        where: { invitations: { status: 'active' } },
      }),
      this.prisma.audit_logs.count({
        where: { action: CHECK_IN_ACTION, entity_type: CHECK_IN_ENTITY },
      }),
      this.prisma.notifications.count({ where: { notification_type: 'guest_wish' } }),
    ]);

    const statusCount = (status: string): number =>
      weddingsByStatus.find((row) => row.status === status)?._count._all ?? 0;
    const replyCount = (status: string): number =>
      repliesByStatus.find((row) => row.attendance_status === status)?._count._all ?? 0;
    const totalWeddings = weddingsByStatus.reduce((sum, row) => sum + row._count._all, 0);

    return {
      users: {
        total: usersTotal,
        admins: adminCount,
        operators: operatorCount,
        customers: Math.max(0, usersTotal - adminCount - operatorCount),
        suspended: suspendedUsers,
      },
      organizations,
      weddings: {
        total: totalWeddings,
        published: statusCount('published'),
        draft: statusCount('draft'),
      },
      guests,
      invitations,
      replies: {
        attending: replyCount('attending'),
        declined: replyCount('declined'),
        maybe: replyCount('maybe'),
      },
      pendingReplies: Math.max(0, invitations - answeredInvitations.length),
      checkIns,
      guestMessages,
    };
  }

  /** Every wedding on the platform with its guest, reply and arrival counters. */
  async weddings(): Promise<AdminWeddingSummary[]> {
    const weddings = await this.prisma.weddings.findMany({
      where: { deleted_at: null },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        slug: true,
        title: true,
        groom_name: true,
        bride_name: true,
        status: true,
        organizations: { select: { slug: true } },
        wedding_events: {
          where: { event_type: 'ceremony', deleted_at: null },
          orderBy: { start_at: 'asc' },
          take: 1,
          select: { start_at: true },
        },
      },
    });
    if (weddings.length === 0) {
      return [];
    }

    const invitations = await this.prisma.invitations.findMany({
      where: { status: 'active', wedding_id: { in: weddings.map((w) => w.id) } },
      select: { id: true, wedding_id: true },
    });
    const invitationIds = invitations.map((invitation) => invitation.id);
    const weddingOfInvitation = new Map(invitations.map((inv) => [inv.id, inv.wedding_id]));

    const [guestRows, replyRows, arrivalRows] = await Promise.all([
      this.prisma.guests.findMany({
        where: { wedding_id: { in: weddings.map((w) => w.id) } },
        select: { wedding_id: true, deleted_at: true },
      }),
      invitationIds.length
        ? this.prisma.rsvp_responses.findMany({
            where: { invitation_id: { in: invitationIds } },
            select: {
              invitation_id: true,
              attendance_status: true,
              event_id: true,
              updated_at: true,
            },
          })
        : Promise.resolve(
            [] as {
              invitation_id: string;
              attendance_status: string;
              event_id: string | null;
              updated_at: Date;
            }[],
          ),
      invitationIds.length
        ? this.prisma.audit_logs.findMany({
            where: {
              action: CHECK_IN_ACTION,
              entity_type: CHECK_IN_ENTITY,
              entity_id: { in: invitationIds },
            },
            select: { entity_id: true },
          })
        : Promise.resolve([] as { entity_id: string | null }[]),
    ]);

    // The latest answer per invitation decides the wedding's attending/declined counters.
    const latestAnswerAt = new Map<string, number>();
    for (const reply of replyRows) {
      latestAnswerAt.set(
        reply.invitation_id,
        Math.max(latestAnswerAt.get(reply.invitation_id) ?? 0, reply.updated_at.getTime()),
      );
    }
    const statusOfInvitation = new Map<string, string>();
    for (const reply of replyRows) {
      if (latestAnswerAt.get(reply.invitation_id) === reply.updated_at.getTime()) {
        statusOfInvitation.set(reply.invitation_id, reply.attendance_status);
      }
    }
    const arrivedInvitations = new Set(arrivalRows.map((row) => row.entity_id));

    const guestsByWedding = new Map<string, number>();
    for (const guest of guestRows) {
      if (guest.deleted_at === null) {
        guestsByWedding.set(guest.wedding_id, (guestsByWedding.get(guest.wedding_id) ?? 0) + 1);
      }
    }

    return weddings.map((wedding) => {
      let attending = 0;
      let declined = 0;
      let checkedIn = 0;
      for (const invitation of invitations) {
        if (invitation.wedding_id !== wedding.id) continue;
        const status = statusOfInvitation.get(invitation.id);
        if (status === 'attending') attending += 1;
        else if (status === 'declined') declined += 1;
        if (arrivedInvitations.has(invitation.id)) checkedIn += 1;
      }
      return {
        id: wedding.id,
        organizationSlug: wedding.organizations.slug,
        slug: wedding.slug,
        title: wedding.title,
        groomName: wedding.groom_name,
        brideName: wedding.bride_name,
        status: wedding.status,
        ceremonyStartsAt: wedding.wedding_events[0]?.start_at.toISOString() ?? null,
        guestCount: guestsByWedding.get(wedding.id) ?? 0,
        attending,
        declined,
        checkedIn,
      };
    });
  }

  /** The attendance counters of one wedding, for the admin report drill-down. */
  weddingSummary(weddingId: string) {
    return this.reports.summary(weddingId);
  }
}
