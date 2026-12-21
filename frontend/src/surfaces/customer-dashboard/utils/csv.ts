import type {
  AttendanceStatus,
  DeliveryChannel,
  DeliveryStatus,
  GuestCategory,
  GuestGroupRecord,
  GuestRecord,
  InvitationRecord,
} from '../types/dashboard';

export interface ParsedCsvData {
  headers: string[];
  rows: string[][];
}

export type CsvColumnTarget =
  | 'ignore'
  | 'full_name'
  | 'phone'
  | 'email'
  | 'group_name'
  | 'guest_category'
  | 'max_party_size'
  | 'notes';

export type CsvColumnMapping = Record<number, CsvColumnTarget>;

export interface CsvValidatedRow {
  rowNumber: number;
  full_name: string;
  phone: string | null;
  email: string | null;
  group_name: string | null;
  guest_category: GuestCategory;
  max_party_size: number;
  notes: string | null;
  errors: string[];
  duplicateReason: string | null;
}

const VALID_CATEGORIES: GuestCategory[] = [
  'Bride Family',
  'Groom Family',
  'Friends',
  'Colleagues',
  'VIP',
];

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvText(rawText: string): ParsedCsvData {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = splitCsvLine(lines[0]!);
  const rows = lines.slice(1).map(splitCsvLine);
  return { headers, rows };
}

export function suggestCsvMapping(headers: string[]): CsvColumnMapping {
  const mapping: CsvColumnMapping = {};
  headers.forEach((header, idx) => {
    const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (h === 'fullname' || h === 'name' || h === 'guestname') {
      mapping[idx] = 'full_name';
    } else if (h.includes('phone') || h.includes('mobile') || h.includes('tel')) {
      mapping[idx] = 'phone';
    } else if (h.includes('email') || h.includes('mail')) {
      mapping[idx] = 'email';
    } else if (h.includes('group')) {
      mapping[idx] = 'group_name';
    } else if (h.includes('category') || h.includes('side')) {
      mapping[idx] = 'guest_category';
    } else if (h.includes('seat') || h.includes('party') || h.includes('max')) {
      mapping[idx] = 'max_party_size';
    } else if (h.includes('note')) {
      mapping[idx] = 'notes';
    } else {
      mapping[idx] = 'ignore';
    }
  });
  return mapping;
}

export function normalizeEthiopianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (!cleaned) return null;
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }
  if (/^251[79]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
}

export function validateCsvRows(
  parsed: ParsedCsvData,
  mapping: CsvColumnMapping,
  existingGuests: GuestRecord[],
): CsvValidatedRow[] {
  const existingPhones = new Set(
    existingGuests
      .filter((g) => !g.deleted_at && g.phone)
      .map((g) => normalizeEthiopianPhone(g.phone)!),
  );
  const existingEmails = new Set(
    existingGuests
      .filter((g) => !g.deleted_at && g.email)
      .map((g) => g.email!.trim().toLowerCase()),
  );
  const existingNames = new Set(
    existingGuests.filter((g) => !g.deleted_at).map((g) => g.full_name.trim().toLowerCase()),
  );

  const seenPhones = new Set<string>();
  const seenEmails = new Set<string>();

  return parsed.rows.map((cells, rowIdx) => {
    const record: Record<Exclude<CsvColumnTarget, 'ignore'>, string> = {
      full_name: '',
      phone: '',
      email: '',
      group_name: '',
      guest_category: '',
      max_party_size: '',
      notes: '',
    };

    Object.entries(mapping).forEach(([colIdxStr, target]) => {
      if (target !== 'ignore') {
        const value = cells[Number(colIdxStr)] ?? '';
        if (!record[target]) {
          record[target] = value.trim();
        }
      }
    });

    const errors: string[] = [];
    if (!record.full_name) {
      errors.push('Missing full_name');
    }

    const phone = normalizeEthiopianPhone(record.phone);
    if (phone && !/^\+\d{9,15}$/.test(phone)) {
      errors.push('Invalid phone format (expected +251...)');
    }

    const email = record.email ? record.email.toLowerCase() : null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('Invalid email address');
    }

    if (!phone && !email) {
      errors.push('Requires phone or email');
    }

    const parsedSeats = record.max_party_size ? Number(record.max_party_size) : 1;
    const max_party_size =
      Number.isInteger(parsedSeats) && parsedSeats >= 1 && parsedSeats <= 20 ? parsedSeats : 1;
    if (
      record.max_party_size &&
      (!Number.isInteger(parsedSeats) || parsedSeats < 1 || parsedSeats > 20)
    ) {
      errors.push('Seats must be 1–20');
    }

    const matchedCategory = VALID_CATEGORIES.find(
      (cat) => cat.toLowerCase() === record.guest_category.toLowerCase(),
    );
    const guest_category: GuestCategory = matchedCategory ?? 'Friends';

    let duplicateReason: string | null = null;
    if (phone && (existingPhones.has(phone) || seenPhones.has(phone))) {
      duplicateReason = 'Duplicate phone';
    } else if (email && (existingEmails.has(email) || seenEmails.has(email))) {
      duplicateReason = 'Duplicate email';
    } else if (record.full_name && existingNames.has(record.full_name.toLowerCase())) {
      duplicateReason = 'Same name already on list';
    }

    if (phone) seenPhones.add(phone);
    if (email) seenEmails.add(email);

    return {
      rowNumber: rowIdx + 2,
      full_name: record.full_name,
      phone,
      email,
      group_name: record.group_name || null,
      guest_category,
      max_party_size,
      notes: record.notes || null,
      errors,
      duplicateReason,
    };
  });
}

export interface ExportableGuestRow {
  guest: GuestRecord;
  group: GuestGroupRecord | undefined;
  invitation: InvitationRecord | undefined;
  rsvpStatus: AttendanceStatus;
  confirmedSeats: number;
  respondedAt: string | null;
  deliveryChannel: DeliveryChannel;
  deliveryStatus: DeliveryStatus;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildGuestsCsv(rows: ExportableGuestRow[], weddingSlug: string): string {
  const header = [
    'full_name',
    'phone',
    'email',
    'group',
    'guest_category',
    'confirmed_seats',
    'max_party_size',
    'attendance_status',
    'delivery_channel',
    'delivery_status',
    'invitation_link',
    'responded_at',
  ].join(',');

  const lines = rows.map((row) =>
    [
      row.guest.full_name,
      row.guest.phone ?? '',
      row.guest.email ?? '',
      row.group?.name ?? '',
      row.guest.guest_category,
      row.confirmedSeats,
      row.invitation?.max_party_size ?? 1,
      row.rsvpStatus,
      row.deliveryChannel,
      row.deliveryStatus,
      row.invitation
        ? `https://wedora.et/w/${weddingSlug}?invite=${row.invitation.invitation_code}`
        : '',
      row.respondedAt ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...lines].join('\n');
}
