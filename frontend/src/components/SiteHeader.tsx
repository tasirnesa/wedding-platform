import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/locale';
import { LocaleToggle } from './ui/LocaleToggle';
import './SiteHeader.css';

/** The brand and the language switch, shown on every page of the app itself. */
export function SiteHeader() {
  const { t } = useLocale();

  return (
    <header className="site-header">
      <Link to="/" className="site-header__brand">
        {t.brand}
      </Link>
      <LocaleToggle />
    </header>
  );
}
