export const PLATFORM_DEFAULTS = {
  APP_NAME: 'WEDORA',
  TIMEZONE: 'Africa/Addis_Ababa',
  CURRENCY: 'ETB',
  DEFAULT_LOCALE: 'en',
  SUPPORTED_LOCALES: ['en', 'am'] as const,
} as const;

export type SupportedLocale = (typeof PLATFORM_DEFAULTS.SUPPORTED_LOCALES)[number];
