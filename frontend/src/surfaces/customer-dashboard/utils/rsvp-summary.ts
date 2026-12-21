import type {
  AttendanceStatus,
  GuestGroupRecord,
  GuestRecord,
  InvitationRecord,
  RsvpResponseRecord,
  WeddingWorkspaceBundle,
} from '../types/dashboard';

export interface InvitationRsvpSummary {
  invitation: InvitationRecord;
  guest: GuestRecord | undefined;
  group: GuestGroupRecord | undefined;
  overallStatus: AttendanceStatus;
  confirmedSeats: number;
  latestRespondedAt: string | null;
  latestMessage: string | null;
  responses: RsvpResponseRecord[];
}

/** Computes invitation-level attendance summary from per-event responses or pending default. */
export function computeInvitationRsvpSummaries(
  bundle: WeddingWorkspaceBundle,
): InvitationRsvpSummary[] {
  const activeInvitations = bundle.invitations.filter((inv) => inv.status !== 'archived');

  return activeInvitations.map((inv) => {
    const guest = bundle.guests.find((g) => g.id === inv.guest_id);
    const group = bundle.guest_groups.find((gr) => gr.id === guest?.group_id);
    const responses = bundle.rsvp_responses.filter((r) => r.invitation_id === inv.id);

    let overallStatus: AttendanceStatus = 'pending';
    let confirmedSeats = 0;
    let latestRespondedAt: string | null = null;
    let latestMessage: string | null = null;

    if (responses.length > 0) {
      if (responses.some((r) => r.attendance_status === 'attending')) {
        overallStatus = 'attending';
        confirmedSeats = Math.max(
          ...responses.filter((r) => r.attendance_status === 'attending').map((r) => r.party_size),
        );
      } else if (responses.some((r) => r.attendance_status === 'maybe')) {
        overallStatus = 'maybe';
        confirmedSeats = Math.max(
          ...responses.filter((r) => r.attendance_status === 'maybe').map((r) => r.party_size),
        );
      } else if (responses.every((r) => r.attendance_status === 'declined')) {
        overallStatus = 'declined';
      }

      const sorted = [...responses].sort(
        (a, b) => Date.parse(b.responded_at) - Date.parse(a.responded_at),
      );
      latestRespondedAt = sorted[0]?.responded_at ?? null;
      latestMessage = sorted.find((r) => r.guest_message)?.guest_message ?? null;
    }

    return {
      invitation: inv,
      guest,
      group,
      overallStatus,
      confirmedSeats,
      latestRespondedAt,
      latestMessage,
      responses,
    };
  });
}
