import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import * as QRCode from 'qrcode';
import type {
  AuthUser,
  CreateManagedGuestInput,
  GuestAttendanceStatus,
  GuestQrResponse,
  ManagedGuest,
  UpdateManagedGuestInput,
} from '@wedora/shared';
import type { AppEnv } from '../../config/env.config';
import { CHECK_IN_ACTION, CHECK_IN_ENTITY } from '../../common/constants/checkin';
import { PrismaService } from '../../prisma/prisma.service';
import { assertWeddingRole, resolveActorWeddingRole } from '../weddings/weddings.access';
import { loadWeddingContext, type WeddingContext } from './wedding-context';

/** One guest as stored, with the group, the active invitation, but not their reply yet. */
const GUEST_SELECT = {
  id: true,
  full_name: true,
  phone: true,
  email: true,
  guest_category: true,
  notes: true,
  guest_groups: { select: { name: true } },
  invitations: {
    where: { status: 'active' },
    select: {
      id: true,
      invitation_code: true,
      max_party_size: true,
      sent_at: true,
      created_at: true,
    },
  },
} satisfies Prisma.guestsSelect;

type GuestRow = Prisma.guestsGetPayload<{ select: typeof GUEST_SELECT }>;

interface RsvpRow {
  invitation_id: string;
  event_id: string | null;
  attendance_status: string;
  party_size: number;
  guest_message: string | null;
  responded_at: Date;
  updated_at: Date;
}

@Injectable()
export class GuestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  /** The wedding whose guests are being managed, with the parts that decide access. */
  loadContext(organizationSlug: string, weddingSlug: string): Promise<WeddingContext> {
    return loadWeddingContext(this.prisma, organizationSlug, weddingSlug);
  }

  /** The couple's guest list: every live guest with their invitation, reply and arrival. */
  async list(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
  ): Promise<ManagedGuest[]> {
    const context = await this.loadContext(organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor', 'viewer']);
    return this.managedRows(context.id);
  }

  /** Every managed guest of a wedding, without an access check; for the report and admin views. */
  async managedRows(weddingId: string): Promise<ManagedGuest[]> {
    const guests = await this.prisma.guests.findMany({
      where: { wedding_id: weddingId },
      select: GUEST_SELECT,
    });
    const invitationIds = guests.flatMap((guest) => guest.invitations.map((inv) => inv.id));
    if (invitationIds.length === 0) {
      return guests.map((guest) => this.toManagedGuest(guest, null, null));
    }

    const replies = await this.prisma.rsvp_responses.findMany({
      where: { invitation_id: { in: invitationIds } },
      select: {
        invitation_id: true,
        event_id: true,
        attendance_status: true,
        party_size: true,
        guest_message: true,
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
      orderBy: { created_at: 'asc' },
      select: { entity_id: true, created_at: true },
    });

    const replyByInvitation = new Map<string, RsvpRow>();
    for (const row of replies) {
      // The reply that counts is the one for the whole wedding; otherwise the most recent one.
      const existing = replyByInvitation.get(row.invitation_id);
      const wins =
        !existing ||
        (row.event_id === null && existing.event_id !== null) ||
        (row.event_id === existing.event_id && row.updated_at > existing.updated_at);
      if (wins) {
        replyByInvitation.set(row.invitation_id, row);
      }
    }
    const arrivalByInvitation = new Map<string, Date>();
    for (const row of arrivals) {
      if (row.entity_id && !arrivalByInvitation.has(row.entity_id)) {
        arrivalByInvitation.set(row.entity_id, row.created_at);
      }
    }

    return guests.map((guest) => {
      const invitation = guest.invitations[0];
      return this.toManagedGuest(
        guest,
        invitation ? (replyByInvitation.get(invitation.id) ?? null) : null,
        invitation ? (arrivalByInvitation.get(invitation.id) ?? null) : null,
      );
    });
  }

  /** Puts a guest on the couple's list and makes their invitation with its QR code at once. */
  async create(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
    input: CreateManagedGuestInput,
  ): Promise<ManagedGuest> {
    const context = await this.loadContext(organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor']);

    let createdGuestId = '';
    await this.prisma.$transaction(async (tx) => {
      const group_id = await this.resolveGroupId(tx, context.id, input.groupName);
      const eventIds = await this.validEventIds(tx, context.id, input.eventIds);
      const guest = await tx.guests.create({
        data: {
          wedding_id: context.id,
          group_id,
          full_name: input.fullName,
          phone: input.phone ?? null,
          email: input.email ?? null,
          guest_category: input.category ?? null,
          notes: input.notes ?? null,
        },
        select: { id: true },
      });
      createdGuestId = guest.id;
      await tx.invitations.create({
        data: {
          wedding_id: context.id,
          guest_id: guest.id,
          invitation_code: await this.unusedInvitationCode(tx),
          delivery_channel: 'link',
          delivery_status: 'pending',
          max_party_size: input.partySizeAllowed,
          status: 'active',
        },
        select: { id: true },
      });
      if (eventIds.length > 0) {
        await tx.wedding_event_guests.createMany({
          data: eventIds.map((event_id) => ({ event_id, guest_id: guest.id })),
        });
      }
    });

    return (await this.managedRows(context.id)).find((g) => g.id === createdGuestId)!;
  }

  /** Changes a guest already on the list; the fields the request leaves out stay as they are. */
  async update(
    organizationSlug: string,
    weddingSlug: string,
    guestId: string,
    actor: AuthUser,
    input: UpdateManagedGuestInput,
  ): Promise<ManagedGuest> {
    const context = await this.loadContext(organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor']);

    const guest = await this.prisma.guests.findFirst({
      where: { id: guestId, wedding_id: context.id, deleted_at: null },
      select: { id: true, invitations: { where: { status: 'active' }, select: { id: true } } },
    });
    if (!guest) {
      throw new NotFoundException('Guest not found');
    }

    await this.prisma.$transaction(async (tx) => {
      const data: Prisma.guestsUpdateInput = {};
      if (input.fullName !== undefined) data.full_name = input.fullName;
      if (input.email !== undefined) data.email = input.email ?? null;
      if (input.phone !== undefined) data.phone = input.phone ?? null;
      if (input.category !== undefined) data.guest_category = input.category ?? null;
      if (input.notes !== undefined) data.notes = input.notes ?? null;
      if (input.groupName !== undefined) {
        if (input.groupName) {
          const groupId = await this.resolveGroupId(tx, context.id, input.groupName);
          data.guest_groups = groupId ? { connect: { id: groupId } } : { disconnect: {} };
        } else {
          data.guest_groups = { disconnect: {} };
        }
      }
      if (Object.keys(data).length > 0) {
        data.updated_at = new Date();
        await tx.guests.update({ where: { id: guest.id }, data });
      }
      if (input.partySizeAllowed !== undefined) {
        await tx.invitations.updateMany({
          where: { guest_id: guest.id, status: 'active' },
          data: { max_party_size: input.partySizeAllowed },
        });
      }
      if (input.eventIds !== undefined) {
        await tx.wedding_event_guests.deleteMany({ where: { guest_id: guest.id } });
        const eventIds = await this.validEventIds(tx, context.id, input.eventIds);
        if (eventIds.length > 0) {
          await tx.wedding_event_guests.createMany({
            data: eventIds.map((event_id) => ({ event_id, guest_id: guest.id })),
          });
        }
      }
    });

    return (await this.managedRows(context.id)).find((g) => g.id === guest.id)!;
  }

  /** Takes a guest off the list; their invitation's code stops working at the door. */
  async remove(
    organizationSlug: string,
    weddingSlug: string,
    guestId: string,
    actor: AuthUser,
  ): Promise<void> {
    const context = await this.loadContext(organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor']);

    const guest = await this.prisma.guests.findFirst({
      where: { id: guestId, wedding_id: context.id, deleted_at: null },
      select: { id: true },
    });
    if (!guest) {
      throw new NotFoundException('Guest not found');
    }
    await this.prisma.guests.update({
      where: { id: guest.id },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
  }

  /**
   * Sends the guest their invitation: the guest is put back on the list if they had been taken
   * off, an invitation is created when they have none, and the moment of sending is recorded.
   */
  async invite(
    organizationSlug: string,
    weddingSlug: string,
    guestId: string,
    actor: AuthUser,
  ): Promise<{ guest: ManagedGuest; qr: GuestQrResponse }> {
    const context = await this.loadContext(organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor']);

    const guest = await this.prisma.guests.findFirst({
      where: { id: guestId, wedding_id: context.id },
      select: {
        id: true,
        deleted_at: true,
        invitations: { where: { status: 'active' }, select: { id: true, invitation_code: true } },
      },
    });
    if (!guest) {
      throw new NotFoundException('Guest not found');
    }

    const invitationCode = await this.prisma.$transaction(async (tx) => {
      if (guest.deleted_at !== null) {
        await tx.guests.update({
          where: { id: guest.id },
          data: { deleted_at: null, updated_at: new Date() },
        });
      }
      const existing = guest.invitations[0];
      if (existing) {
        await tx.invitations.update({
          where: { id: existing.id },
          data: { sent_at: new Date(), updated_at: new Date() },
        });
        return existing.invitation_code;
      }
      const code = await this.unusedInvitationCode(tx);
      await tx.invitations.create({
        data: {
          wedding_id: context.id,
          guest_id: guest.id,
          invitation_code: code,
          delivery_channel: 'link',
          delivery_status: 'pending',
          max_party_size: 1,
          status: 'active',
        },
        select: { id: true },
      });
      return code;
    });

    const managed = (await this.managedRows(context.id)).find((g) => g.id === guest.id)!;
    return { guest: managed, qr: await this.qrFor(invitationCode) };
  }

  /** The guest's QR picture and the address a scan of it opens. */
  async qr(
    organizationSlug: string,
    weddingSlug: string,
    guestId: string,
    actor: AuthUser,
  ): Promise<GuestQrResponse> {
    const context = await this.loadContext(organizationSlug, weddingSlug);
    assertWeddingRole(resolveActorWeddingRole(actor, context), ['owner', 'editor', 'viewer']);

    const guest = await this.prisma.guests.findFirst({
      where: { id: guestId, wedding_id: context.id, deleted_at: null },
      select: {
        invitations: {
          where: { status: 'active' },
          select: { invitation_code: true },
          take: 1,
        },
      },
    });
    const code = guest?.invitations[0]?.invitation_code;
    if (!code) {
      throw new BadRequestException('Invite this guest first; they have no QR code yet');
    }
    return this.qrFor(code);
  }

  /** Builds the QR picture that carries the door staff's address for one invitation code. */
  private async qrFor(invitationCode: string): Promise<GuestQrResponse> {
    const checkInUrl = `${this.config.get('PUBLIC_APP_URL')}/scan/${invitationCode}`;
    let svg: string;
    try {
      svg = await QRCode.toString(checkInUrl, { type: 'svg', margin: 1, width: 320 });
    } catch (error) {
      throw new InternalServerErrorException('The QR code could not be drawn');
    }
    return { invitationCode, checkInUrl, svg };
  }

  /** Shapes one stored guest, with their reply and arrival when there are any. */
  private toManagedGuest(
    guest: GuestRow,
    reply: RsvpRow | null,
    arrival: Date | null,
  ): ManagedGuest {
    const invitation = guest.invitations[0];
    return {
      id: guest.id,
      fullName: guest.full_name,
      phone: guest.phone,
      email: guest.email,
      category: guest.guest_category,
      notes: guest.notes,
      groupName: guest.guest_groups?.name ?? null,
      partySizeAllowed: invitation?.max_party_size ?? 1,
      invitationId: invitation?.id ?? null,
      invitationCode: invitation?.invitation_code ?? null,
      invitedAt: (invitation?.sent_at ?? invitation?.created_at)?.toISOString() ?? null,
      attendance: reply ? (reply.attendance_status as GuestAttendanceStatus) : null,
      partySize: reply ? reply.party_size : null,
      guestMessage: reply?.guest_message ?? null,
      respondedAt: reply?.responded_at.toISOString() ?? null,
      checkedInAt: arrival ? arrival.toISOString() : null,
    };
  }

  /** The id of the named group of the wedding, creating the group when it is new. */
  private async resolveGroupId(
    tx: Prisma.TransactionClient,
    weddingId: string,
    groupName?: string,
  ): Promise<string | null> {
    const name = groupName?.trim();
    if (!name) {
      return null;
    }
    const existing = await tx.guest_groups.findUnique({
      where: { wedding_id_name: { wedding_id: weddingId, name } },
      select: { id: true },
    });
    if (existing) {
      return existing.id;
    }
    try {
      return (
        await tx.guest_groups.create({
          data: { wedding_id: weddingId, name },
          select: { id: true },
        })
      ).id;
    } catch (error) {
      // Two invites can add the same new group at once; the loser reuses the winner's row.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await tx.guest_groups.findUnique({
          where: { wedding_id_name: { wedding_id: weddingId, name } },
          select: { id: true },
        });
        if (winner) {
          return winner.id;
        }
      }
      throw error;
    }
  }

  /** Keeps only the ids of this wedding's own celebrations. */
  private async validEventIds(
    tx: Prisma.TransactionClient,
    weddingId: string,
    ids: string[],
  ): Promise<string[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await tx.wedding_events.findMany({
      where: { id: { in: ids }, wedding_id: weddingId, deleted_at: null },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /** A fresh unguessable invitation code; the QR picture carries it. */
  private async unusedInvitationCode(tx: Prisma.TransactionClient): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = randomBytes(12).toString('hex');
      const taken = await tx.invitations.findUnique({
        where: { invitation_code: code },
        select: { id: true },
      });
      if (!taken) {
        return code;
      }
    }
    throw new InternalServerErrorException('An invitation code could not be created');
  }
}
