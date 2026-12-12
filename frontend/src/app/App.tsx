import { useState } from 'react';
import { PLATFORM_DEFAULTS, SupportedLocale } from '@wedora/shared';
import en from '../i18n/en/common.json';
import am from '../i18n/am/common.json';

const dictionaries = { en, am } as const;

export function App() {
  const [locale, setLocale] = useState<SupportedLocale>(PLATFORM_DEFAULTS.DEFAULT_LOCALE);
  const t = dictionaries[locale];

  return (
    <main
      style={{
        fontFamily: 'system-ui, sans-serif',
        maxWidth: 840,
        margin: '3rem auto',
        padding: '0 1.5rem',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>{t.brand}</h1>
        <button type="button" onClick={() => setLocale((prev) => (prev === 'en' ? 'am' : 'en'))}>
          {locale === 'en' ? 'አማርኛ' : 'English'}
        </button>
      </header>
      <p>{t.tagline}</p>
      <section>
        <h2>Surfaces</h2>
        <ul>
          <li>{t.surfaces.publicSite}</li>
          <li>{t.surfaces.customerDashboard}</li>
          <li>{t.surfaces.invitationRenderer}</li>
          <li>{t.surfaces.adminConsole}</li>
        </ul>
      </section>
    </main>
  );
}
