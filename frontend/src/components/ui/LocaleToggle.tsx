import { useLocale } from '../../i18n/locale';
import type { SupportedLocale } from '@wedora/shared';

/** Every language the app itself can be read in, with its own name in its own script. */
const APP_LOCALES: { code: SupportedLocale; ownName: string }[] = [
  { code: 'en', ownName: 'English' },
  { code: 'am', ownName: 'አማርኛ' },
  { code: 'om', ownName: 'Afaan Oromoo' },
];

/** Switches the app between its languages; the label names the one it will switch to. */
export function LocaleToggle() {
  const { locale, setLocale } = useLocale();
  const currentIndex = APP_LOCALES.findIndex((option) => option.code === locale);
  const next = APP_LOCALES[(currentIndex + 1) % APP_LOCALES.length] ?? APP_LOCALES[0]!;

  return (
    <button
      type="button"
      className="link-button"
      lang={next.code}
      onClick={() => setLocale(next.code)}
    >
      {next.ownName}
    </button>
  );
}
