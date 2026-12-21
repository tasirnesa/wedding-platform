import { describe, expect, it } from 'vitest';
import { dictionaryFor } from './locale';
import en from './en/common.json';
import am from './am/common.json';
import om from './om/common.json';

/** Every leaf of a dictionary as dotted paths, so two files can be compared key by key. */
function flatKeys(dictionary: unknown, prefix = ''): string[] {
  return Object.entries(dictionary as Record<string, unknown>).flatMap(([key, value]) =>
    value && typeof value === 'object'
      ? flatKeys(value, prefix ? `${prefix}.${key}` : key)
      : [prefix ? `${prefix}.${key}` : key],
  );
}

const englishKeys = flatKeys(en).sort();

describe('dictionaries', () => {
  it('gives Amharic and Afaan Oromoo exactly the English set of keys', () => {
    expect(flatKeys(am).sort()).toEqual(englishKeys);
    expect(flatKeys(om).sort()).toEqual(englishKeys);
  });

  it('carries Afaan Oromoo translations for the parts a guest reads', () => {
    const omText = dictionaryFor('om');
    expect(omText.invitation.inviteLine).not.toBe(en.invitation.inviteLine);
    expect(omText.invitation.sections.when).toBe('Yeroo');
    expect(omText.create.languageAfaanOromoo).toBe('Afaan Oromoo');
    expect(dictionaryFor('fr')).toBe(dictionaryFor('en'));
  });
});
