import { z } from 'zod';
import { PLATFORM_DEFAULTS } from '../constants';

// The web form sends the values produced by <input type="date"> and <input type="time">.
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date as YYYY-MM-DD');
const isoTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected a time as HH:mm');

export const createCeremonyInvitationSchema = z.object({
  groomName: z.string().trim().min(1).max(150),
  brideName: z.string().trim().min(1).max(150),
  ceremonyDate: isoDate,
  ceremonyTime: isoTime,
  venueName: z.string().trim().min(1).max(200),
  venueAddress: z.string().trim().max(500).optional(),
  message: z.string().trim().max(1000).optional(),
  language: z.enum(PLATFORM_DEFAULTS.SUPPORTED_LOCALES),
  timeZone: z.string().trim().min(1).default(PLATFORM_DEFAULTS.TIMEZONE),
});

export type CreateCeremonyInvitationInput = z.infer<typeof createCeremonyInvitationSchema>;
