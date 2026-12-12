import { Link } from 'react-router-dom';
import { SiteHeader } from '../../components/SiteHeader';
import { useLocale } from '../../i18n/locale';
import './HomePage.css';

export function HomePage() {
  const { t } = useLocale();

  return (
    <div className="page">
      <SiteHeader />
      <main className="home">
        <h1 className="home__brand">{t.brand}</h1>
        <p className="home__tagline">{t.tagline}</p>
        <Link to="/create" className="button">
          {t.home.createInvitation}
        </Link>
      </main>
    </div>
  );
}
