import type { InvitationCardColors, SupportedLocale } from '@wedora/shared';
import type { CalendarMode } from '../../../lib/ethiopian-calendar';

export type WeddingStatus =
  | 'draft'
  | 'pending_payment'
  | 'ready_to_publish'
  | 'published'
  | 'unpublished'
  | 'suspended'
  | 'expired'
  | 'archived';

export type WeddingRole = 'owner' | 'editor' | 'viewer';

export type GuestCategory = 'Bride Family' | 'Groom Family' | 'Friends' | 'Colleagues' | 'VIP';

export type AttendanceStatus = 'attending' | 'pending' | 'maybe' | 'declined';

export type DeliveryChannel = 'link' | 'whatsapp' | 'telegram' | 'sms' | 'email';

export type DeliveryStatus = 'created' | 'sent' | 'delivered' | 'failed' | 'revoked';

export type InvitationStatus = 'active' | 'revoked' | 'archived';

export type DashboardSection =
  'overview' | 'editor' | 'events' | 'guests' | 'rsvp' | 'media' | 'billing' | 'settings';

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  owner_user_id: string;
  organization_type: 'individual' | 'planner';
  status: 'active' | 'suspended';
}

export interface WeddingRecord {
  id: string;
  organization_id: string;
  slug: string;
  title: string;
  bride_name: string;
  groom_name: string;
  description: string;
  wedding_date: string;
  calendar_type: CalendarMode;
  calendar_input: string | null;
  timezone: 'Africa/Addis_Ababa';
  primary_language: SupportedLocale;
  status: WeddingStatus;
  published_at: string | null;
  expires_at: string | null;
}

export interface WeddingMemberRecord {
  id: string;
  wedding_id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: WeddingRole;
  permissions: Record<string, boolean>;
  status: 'active' | 'invited';
}

export interface WeddingEventRecord {
  id: string;
  wedding_id: string;
  event_name: string;
  event_name_am: string;
  event_type: 'ceremony' | 'melse' | 'reception' | 'dinner';
  start_at: string;
  end_at: string | null;
  venue_name: string;
  venue_name_am: string;
  address: string;
  maps_url: string;
  is_public: boolean;
  rsvp_required: boolean;
  capacity: number;
}

export interface InvitationPageRecord {
  id: string;
  wedding_id: string;
  template_version_id: string;
  template_name: string;
  version_number: number;
  title: string;
  content: {
    hero_subtitle: string;
    hero_subtitle_am: string;
    photo_url: string | null;
    welcome_note: string;
    welcome_note_am: string;
  };
  custom_css_tokens: InvitationCardColors;
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  updated_at: string;
  has_valid_template: boolean;
}

export interface PackageSummaryRecord {
  package_id: string;
  name: string;
  is_free_tier: boolean;
  order_status: 'paid' | 'pending_payment';
  expires_at: string;
  guest_limit: number;
  storage_mb_limit: number;
  storage_mb_used: number;
}

export interface GuestGroupRecord {
  id: string;
  wedding_id: string;
  name: string;
  description: string | null;
}

export interface GuestRecord {
  id: string;
  wedding_id: string;
  group_id: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  guest_category: GuestCategory;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface InvitationRecord {
  id: string;
  wedding_id: string;
  guest_id: string;
  invitation_code: string;
  delivery_channel: DeliveryChannel;
  sent_at: string | null;
  delivery_status: DeliveryStatus;
  max_party_size: number;
  status: InvitationStatus;
}

export interface WeddingEventGuestRecord {
  event_id: string;
  guest_id: string;
}

export interface RsvpResponseRecord {
  id: string;
  invitation_id: string;
  event_id: string | null;
  attendance_status: AttendanceStatus;
  party_size: number;
  guest_message: string | null;
  responded_at: string;
  updated_at: string;
}

export interface RsvpHistoryRecord {
  id: string;
  invitation_id: string;
  previous_status: AttendanceStatus | null;
  new_status: AttendanceStatus;
  previous_party_size: number;
  new_party_size: number;
  guest_message: string | null;
  responded_at: string;
  actor_name: string;
}

export interface NotificationRecord {
  id: string;
  wedding_id: string;
  title: string;
  message: string;
  created_at: string;
  unread: boolean;
}

export interface WeddingWorkspaceBundle {
  wedding: WeddingRecord;
  ownership: 'owned' | 'member';
  current_user_role: WeddingRole;
  members: WeddingMemberRecord[];
  events: WeddingEventRecord[];
  invitation_page: InvitationPageRecord | null;
  package_summary: PackageSummaryRecord;
  guest_groups: GuestGroupRecord[];
  guests: GuestRecord[];
  invitations: InvitationRecord[];
  wedding_event_guests: WeddingEventGuestRecord[];
  rsvp_responses: RsvpResponseRecord[];
  rsvp_history: RsvpHistoryRecord[];
  notifications: NotificationRecord[];
}
