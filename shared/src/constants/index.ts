export const PLATFORM_DEFAULTS = {
  APP_NAME: 'WEDORA',
  TIMEZONE: 'Africa/Addis_Ababa',
  CURRENCY: 'ETB',
  DEFAULT_LOCALE: 'en',
  SUPPORTED_LOCALES: ['en', 'am', 'om'] as const,
} as const;

export type SupportedLocale = (typeof PLATFORM_DEFAULTS.SUPPORTED_LOCALES)[number];

export * from './invitation-themes';
export * from './google-maps';
export * from './ceremony-music';
export * from './invitation-site';
export * from './auth';
