import { Link } from 'react-router-dom';
import { defaultDashboardForUser, hasPlatformRole, useAuth } from '../../auth/auth-context';
import { SiteHeader } from '../../components/SiteHeader';
import { useLocale } from '../../i18n/locale';
import './HomePage.css';

export function HomePage() {
  const { t } = useLocale();
  const { user } = useAuth();
  const canAccessAdmin = hasPlatformRole(user, ['admin', 'operator']);

  return (
    <div className="page">
      <SiteHeader />
      <main className="home">
        <h1 className="home__brand">{t.brand}</h1>
        <p className="home__tagline">{t.tagline}</p>
        <div className="home__actions">
          <Link to="/create" className="button">
            {t.home.createInvitation}
          </Link>
          <Link
            to={user ? defaultDashboardForUser(user) : '/dashboard'}
            className="button button--secondary"
          >
            {t.home.openDashboard}
          </Link>
          {canAccessAdmin ? (
            <Link to="/admin" className="button button--secondary">
              {t.nav.adminConsole}
            </Link>
          ) : !user ? (
            <Link to="/login" className="button button--secondary">
              {t.auth.signIn}
            </Link>
          ) : null}
        </div>
      </main>
    </div>
  );
}
