import { z } from 'zod';
import { PLATFORM_DEFAULTS } from '@wedora/shared';

const TIME_ZONES = new Set(Intl.supportedValuesOf('timeZone'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  APP_TIMEZONE: z
    .string()
    .refine((value) => TIME_ZONES.has(value), {
      message: `must be a valid IANA time zone, for example ${PLATFORM_DEFAULTS.TIMEZONE}`,
    })
    .default(PLATFORM_DEFAULTS.TIMEZONE),
  DEFAULT_CURRENCY: z.string().min(3).max(3).default(PLATFORM_DEFAULTS.CURRENCY),
  // Folder photos are saved in, relative to where the API is started from.
  UPLOAD_DIR: z.string().min(1).default('uploads'),
  AUTH_SECRET: z.string().min(16).default('wedora-local-dev-secret-key'),
  // Where the web app is reached, so QR codes can carry a full address a scan opens.
  PUBLIC_APP_URL: z.string().trim().min(1).default('http://localhost:5173'),
});

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Validates the environment once, when the application starts.
 * Read the result by injecting ConfigService<AppEnv, true>.
 */
export function validateEnv(env: Record<string, unknown>): AppEnv {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment variables. Check the .env file at the project root (see .env.example).\n${problems}`,
    );
  }
  return result.data;
}
