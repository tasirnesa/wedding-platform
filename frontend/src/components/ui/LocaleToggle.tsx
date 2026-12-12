import { useLocale } from '../../i18n/locale';

/** Switches the app between English and Amharic. The label names the other language. */
export function LocaleToggle() {
  const { locale, setLocale } = useLocale();
  const nextLocale = locale === 'en' ? 'am' : 'en';

  return (
    <button
      type="button"
      className="link-button"
      lang={nextLocale}
      onClick={() => setLocale(nextLocale)}
    >
      {nextLocale === 'am' ? 'አማርኛ' : 'English'}
    </button>
  );
}
