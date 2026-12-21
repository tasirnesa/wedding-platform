import { createContext, useContext } from 'react';
import type { SupportedLocale } from '@wedora/shared';
import en from './en/common.json';
import am from './am/common.json';
import om from './om/common.json';

/** The English file defines the shape every translation must have. */
export type Dictionary = typeof en;

const dictionaries: Record<SupportedLocale, Dictionary> = { en, am, om };

export interface LocaleState {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  /** Translations for the language the user has chosen for the app. */
  t: Dictionary;
}

export const LocaleContext = createContext<LocaleState | null>(null);

/** The app's current language and its translations. Must be used inside LocaleProvider. */
export function useLocale(): LocaleState {
  const state = useContext(LocaleContext);
  if (!state) {
    throw new Error('useLocale must be used inside <LocaleProvider>.');
  }
  return state;
}

/** Translations for a language the API named, falling back to English if it is unknown. */
export function dictionaryFor(language: string): Dictionary {
  if (language === 'am') return dictionaries.am;
  if (language === 'om') return dictionaries.om;
  return dictionaries.en;
}
