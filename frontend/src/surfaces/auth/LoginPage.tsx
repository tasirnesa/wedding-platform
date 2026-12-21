import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { defaultDashboardForUser, hasPlatformRole, useAuth } from '../../auth/auth-context';
import { LocaleToggle } from '../../components/ui/LocaleToggle';
import { useLocale } from '../../i18n/locale';
import { getSetupStatus } from '../../lib/api/auth';
import { ApiError } from '../../lib/api/client';

export function LoginPage() {
  const { t } = useLocale();
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    void getSetupStatus()
      .then((res) => {
        if (!cancelled) {
          setHasAdmin(res.hasAdmin);
        }
      })
      .catch(() => {
        // Ignore network errors while probing initial admin setup status.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (user) {
    return <Navigate to={defaultDashboardForUser(user)} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const signedInUser = await login({ identifier: identifier.trim(), password });
      const canReturnToFrom =
        fromPath &&
        (!fromPath.startsWith('/admin') || hasPlatformRole(signedInUser, ['admin', 'operator']));
      navigate(canReturnToFrom ? fromPath : defaultDashboardForUser(signedInUser), {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.errorMessage() ?? t.auth.invalidCredentials);
      } else {
        setErrorMessage(t.auth.invalidCredentials);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f6f3fb] via-white to-[#fdf7ef] flex flex-col">
      <header className="w-full max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link
          to="/"
          className="text-xl font-bold tracking-[0.22em] text-[#35205d] no-underline hover:opacity-80"
        >
          {t.brand}
        </Link>
        <LocaleToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white rounded-3xl border border-purple-100 shadow-xl shadow-purple-900/5 p-8">
          <div className="flex items-center gap-2.5 text-[#5b21b6] mb-3">
            <Sparkles className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-widest">{t.brand}</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">{t.auth.loginTitle}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{t.auth.loginSubtitle}</p>

          {!hasAdmin ? (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">{t.auth.setupAdminNotice}</p>
                  <Link
                    to="/setup-admin"
                    className="mt-1 inline-block font-semibold text-[#5b21b6] underline hover:text-[#4c1d95]"
                  >
                    {t.auth.setupAdminAction}
                  </Link>
                </div>
              </div>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                {t.auth.identifier}
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t.auth.identifierPlaceholder}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                {t.auth.password}
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-[#5b21b6] to-[#7c3aed] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting ? t.auth.signingIn : t.auth.signIn}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center text-sm text-slate-600">
            <span>{t.auth.noAccountYet} </span>
            <Link to="/register" className="font-semibold text-[#5b21b6] hover:underline">
              {t.auth.registerCta}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
