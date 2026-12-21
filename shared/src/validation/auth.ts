import { z } from 'zod';
import {
  normalizePhoneNumber,
  ORGANIZATION_TYPES,
  PLATFORM_ROLES,
  USER_STATUSES,
  WEDDING_ROLES,
} from '../constants/auth';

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

const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(150),
    email: optionalEmail,
    phone: optionalPhone,
    password: passwordField,
    organizationName: z.string().trim().max(150).optional(),
    organizationType: z.enum(ORGANIZATION_TYPES).default('individual'),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Provide an email address or a phone number',
    path: ['email'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const setupAdminSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(150),
    email: optionalEmail,
    phone: optionalPhone,
    password: passwordField,
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Provide an email address or a phone number',
    path: ['email'],
  });

export type SetupAdminInput = z.infer<typeof setupAdminSchema>;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or phone number').max(255),
  password: z.string().min(1, 'Enter your password').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(1),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const createUserAdminSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150),
    email: optionalEmail,
    phone: optionalPhone,
    password: passwordField,
    platformRole: z.enum(PLATFORM_ROLES).default('customer'),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Provide an email address or a phone number',
    path: ['email'],
  });

export type CreateUserAdminInput = z.infer<typeof createUserAdminSchema>;

export const updateUserAdminSchema = z.object({
  platformRole: z.enum(PLATFORM_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export type UpdateUserAdminInput = z.infer<typeof updateUserAdminSchema>;

export const addWeddingMemberSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter member email or phone').max(255),
  fullName: z.string().trim().min(2).max(150).optional(),
  role: z.enum(WEDDING_ROLES).default('editor'),
});

export type AddWeddingMemberInput = z.infer<typeof addWeddingMemberSchema>;

export const updateWeddingMemberSchema = z.object({
  role: z.enum(WEDDING_ROLES),
});

export type UpdateWeddingMemberInput = z.infer<typeof updateWeddingMemberSchema>;
