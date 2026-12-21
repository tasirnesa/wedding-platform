import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck, UserPlus } from 'lucide-react';
import type { OrganizationType } from '@wedora/shared';
import { defaultDashboardForUser, useAuth } from '../../auth/auth-context';
import { LocaleToggle } from '../../components/ui/LocaleToggle';
import { useLocale } from '../../i18n/locale';
import { getSetupStatus } from '../../lib/api/auth';
import { ApiError } from '../../lib/api/client';

interface RegisterPageProps {
  mode?: 'register' | 'setup-admin';
}

export function RegisterPage({ mode = 'register' }: RegisterPageProps) {
  const { t } = useLocale();
  const { user, register, setupAdmin } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState<OrganizationType>('individual');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [adminAlreadyExists, setAdminAlreadyExists] = useState(false);

  const isSetupAdmin = mode === 'setup-admin';

  useEffect(() => {
    if (!isSetupAdmin) return;
    let cancelled = false;
    void getSetupStatus()
      .then((res) => {
        if (!cancelled) {
          setAdminAlreadyExists(res.hasAdmin);
        }
      })
      .catch(() => {
        // Allow form submit to handle server validation if status check fails.
      });
    return () => {
      cancelled = true;
    };
  }, [isSetupAdmin]);

  if (user) {
    return <Navigate to={defaultDashboardForUser(user)} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() && !phone.trim()) {
      setErrorMessage(t.auth.emailOrPhoneHint);
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = isSetupAdmin
        ? await setupAdmin({
            fullName: fullName.trim(),
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            password,
          })
        : await register({
            fullName: fullName.trim(),
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            password,
            organizationName: organizationName.trim() || undefined,
            organizationType,
          });
      navigate(defaultDashboardForUser(signedInUser), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldError = err.fieldErrors()?.[0]?.message;
        setErrorMessage(fieldError ?? err.errorMessage() ?? t.auth.invalidCredentials);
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
        <div className="w-full max-w-lg bg-white rounded-3xl border border-purple-100 shadow-xl shadow-purple-900/5 p-8">
          <div className="flex items-center gap-2 text-[#5b21b6] mb-3">
            {isSetupAdmin ? <ShieldCheck className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            <span className="text-xs font-semibold uppercase tracking-widest">{t.brand}</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            {isSetupAdmin ? t.auth.setupAdminTitle : t.auth.registerTitle}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {isSetupAdmin ? t.auth.setupAdminSubtitle : t.auth.registerSubtitle}
          </p>

          {isSetupAdmin && adminAlreadyExists ? (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 space-y-3">
              <p>{t.auth.setupAlreadyCompleted}</p>
              <Link
                to="/login"
                className="inline-block rounded-xl bg-[#5b21b6] px-4 py-2 text-white font-semibold"
              >
                {t.auth.signIn}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                >
                  {errorMessage}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="reg-fullname"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  {t.auth.fullName}
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    {t.auth.email}
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="selam@wedora.et"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    {t.auth.phone}
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+251 911 223 344"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  {t.auth.password}
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.userMgmt.passwordHint}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
                />
              </div>

              {!isSetupAdmin ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="reg-org"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      {t.auth.organizationName}
                    </label>
                    <input
                      id="reg-org"
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="Abel & Helen Celebrations"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-type"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      {t.auth.organizationType}
                    </label>
                    <select
                      id="reg-type"
                      value={organizationType}
                      onChange={(e) => setOrganizationType(e.target.value as OrganizationType)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:border-[#5b21b6] focus:outline-none focus:ring-2 focus:ring-purple-200"
                    >
                      <option value="individual">{t.auth.orgIndividual}</option>
                      <option value="planner">{t.auth.orgPlanner}</option>
                      <option value="agency">{t.auth.orgAgency}</option>
                    </select>
                  </div>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-[#5b21b6] to-[#7c3aed] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
              >
                {submitting
                  ? t.auth.creatingAccount
                  : isSetupAdmin
                    ? t.auth.setupAdminAction
                    : t.auth.createAccount}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 text-center text-sm text-slate-600">
            <span>{t.auth.alreadyHaveAccount} </span>
            <Link to="/login" className="font-semibold text-[#5b21b6] hover:underline">
              {t.auth.signIn}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
