import { Link, useLocation, useNavigate } from 'react-router-dom';
import { hasPlatformRole, useAuth } from '../auth/auth-context';
import { useLocale } from '../i18n/locale';
import { LocaleToggle } from './ui/LocaleToggle';
import './SiteHeader.css';

/** The brand, primary workspace navigation, and language switch shown on app pages. */
export function SiteHeader() {
  const { t } = useLocale();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const canAccessAdmin = hasPlatformRole(user, ['admin', 'operator']);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="site-header">
      <div className="site-header__left">
        <Link to="/" className="site-header__brand">
          {t.brand}
        </Link>
        <nav className="site-header__nav" aria-label="Primary">
          <Link
            to="/dashboard"
            className={
              pathname.startsWith('/dashboard')
                ? 'site-header__link site-header__link--active'
                : 'site-header__link'
            }
          >
            {t.nav.dashboard}
          </Link>
          {canAccessAdmin ? (
            <Link
              to="/admin"
              className={
                pathname === '/admin'
                  ? 'site-header__link site-header__link--active'
                  : 'site-header__link'
              }
            >
              {t.nav.adminConsole}
            </Link>
          ) : null}
          <Link
            to="/create"
            className={
              pathname === '/create'
                ? 'site-header__link site-header__link--active'
                : 'site-header__link'
            }
          >
            {t.nav.newInvitation}
          </Link>
        </nav>
      </div>
      <div className="flex items-center gap-3">
        {user ? (
          <>
            <span className="hidden sm:inline text-xs font-medium text-slate-600">
              {user.fullName}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t.auth.signOut}
            </button>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 no-underline"
            >
              {t.auth.signIn}
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-[#5b21b6] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 no-underline"
            >
              {t.auth.createAccount}
            </Link>
          </>
        )}
        <LocaleToggle />
      </div>
    </header>
  );
}
