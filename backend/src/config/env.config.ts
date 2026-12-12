import { PLATFORM_DEFAULTS } from '@wedora/shared';

export interface AppEnvConfig {
  nodeEnv: string;
  port: number;
  timezone: string;
  currency: string;
  databaseConfigured: boolean;
}

/**
 * Reads safe non-secret runtime defaults from environment variables.
 */
export function getAppEnvConfig(): AppEnvConfig {
  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    timezone: process.env.APP_TIMEZONE ?? PLATFORM_DEFAULTS.TIMEZONE,
    currency: process.env.DEFAULT_CURRENCY ?? PLATFORM_DEFAULTS.CURRENCY,
    databaseConfigured: Boolean(process.env.DATABASE_URL),
  };
}
