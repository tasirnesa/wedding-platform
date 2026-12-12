import { useMemo, useState, type ReactNode } from 'react';
import { PLATFORM_DEFAULTS, type SupportedLocale } from '@wedora/shared';
import { dictionaryFor, LocaleContext } from './locale';

/** Provides the app's language. The language starts at the platform default and can be switched. */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<SupportedLocale>(PLATFORM_DEFAULTS.DEFAULT_LOCALE);
  const state = useMemo(() => ({ locale, setLocale, t: dictionaryFor(locale) }), [locale]);

  return <LocaleContext.Provider value={state}>{children}</LocaleContext.Provider>;
}
