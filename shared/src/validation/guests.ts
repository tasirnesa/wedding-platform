import { z } from 'zod';
import { normalizePhoneNumber } from '../constants/auth';

const optionalEmail = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().toLowerCase().email('Enter a valid email address').max(255).optional(),
);

const optionalPhone = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;
    const normalized = normalizePhoneNumber(value);
    return normalized ?? undefined;
  },
  z
    .string()
    .regex(/^\+\d{9,15}$/, 'Enter a valid phone number such as +251911223344')
    .optional(),
);

const uuid = z.string().trim().min(1).max(60);

/** A guest the couple adds to a wedding's list by hand. */
export const createManagedGuestSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the guest's full name").max(150),
  email: optionalEmail,
  phone: optionalPhone,
  category: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(500).optional(),
  /** Names the group to put the guest in; the group is created when it is new. */
  groupName: z.string().trim().max(100).optional(),
  partySizeAllowed: z.coerce.number().int().min(1).max(20).default(1),
  /** The celebrations the guest is invited to; all of them when empty. */
  eventIds: z.array(uuid).max(30).default([]),
});

export type CreateManagedGuestInput = z.infer<typeof createManagedGuestSchema>;

/** What the couple may change about a guest already on the list. */
export const updateManagedGuestSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the guest's full name").max(150).optional(),
  email: optionalEmail,
  phone: optionalPhone,
  category: z.string().trim().max(50).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  groupName: z.string().trim().max(100).nullable().optional(),
  partySizeAllowed: z.coerce.number().int().min(1).max(20).optional(),
  eventIds: z.array(uuid).max(30).optional(),
});

export type UpdateManagedGuestInput = z.infer<typeof updateManagedGuestSchema>;
