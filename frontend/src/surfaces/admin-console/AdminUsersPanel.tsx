import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { ManagedUserSummary, PlatformRole, UserStatus } from '@wedora/shared';
import { useLocale } from '../../i18n/locale';
import { createAdminUser, listUsers, updateAdminUser } from '../../lib/api/auth';
import { ApiError } from '../../lib/api/client';

interface AdminUsersPanelProps {
  currentUserId?: string;
}

export function AdminUsersPanel({ currentUserId }: AdminUsersPanelProps) {
  const { t } = useLocale();
  const [users, setUsers] = useState<ManagedUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [platformRole, setPlatformRole] = useState<PlatformRole>('customer');
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(
    async (query: string) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const rows = await listUsers(query);
        setUsers(rows);
      } catch (err) {
        if (err instanceof ApiError) {
          setErrorMessage(err.errorMessage() ?? t.userMgmt.loadFailed);
        } else {
          setErrorMessage(t.userMgmt.loadFailed);
        }
      } finally {
        setLoading(false);
      }
    },
    [t.userMgmt.loadFailed],
  );

  useEffect(() => {
    void loadUsers(search);
  }, [loadUsers, search]);

  async function handleCreateUser(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!email.trim() && !phone.trim()) {
      setErrorMessage(t.auth.emailOrPhoneHint);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAdminUser({
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        password,
        platformRole,
      });
      setUsers((prev) => [created, ...prev]);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setPlatformRole('customer');
      setShowCreateForm(false);
      setStatusMessage(t.userMgmt.createSuccess);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldError = err.fieldErrors()?.[0]?.message;
        setErrorMessage(fieldError ?? err.errorMessage() ?? t.userMgmt.loadFailed);
      } else {
        setErrorMessage(t.userMgmt.loadFailed);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: PlatformRole) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await updateAdminUser(userId, { platformRole: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setStatusMessage(t.userMgmt.updateSuccess);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.errorMessage() ?? t.userMgmt.loadFailed);
      }
    }
  }

  async function handleToggleStatus(user: ManagedUserSummary) {
    setErrorMessage(null);
    setStatusMessage(null);
    const nextStatus: UserStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      const updated = await updateAdminUser(user.id, { status: nextStatus });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      setStatusMessage(t.userMgmt.updateSuccess);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.errorMessage() ?? t.userMgmt.loadFailed);
      }
    }
  }

  return (
    <section className="dash-card space-y-5">
      <div className="dash-card__head flex-wrap gap-3">
        <div>
          <h2 className="dash-card__title">{t.userMgmt.title}</h2>
          <p className="adm-muted mt-1">{t.userMgmt.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="rounded-xl bg-[#5b21b6] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
        >
          {showCreateForm ? t.wedoraDash.cancel : `+ ${t.userMgmt.addUser}`}
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
        >
          {errorMessage}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800"
        >
          {statusMessage}
        </div>
      ) : null}

      {showCreateForm ? (
        <form
          onSubmit={handleCreateUser}
          className="rounded-2xl border border-purple-100 bg-purple-50/40 p-4 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">{t.userMgmt.createTitle}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="adm-user-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.auth.fullName}
              </label>
              <input
                id="adm-user-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="adm-user-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.auth.email}
              </label>
              <input
                id="adm-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="adm-user-phone"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.auth.phone}
              </label>
              <input
                id="adm-user-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251911..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="adm-user-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.auth.password}
              </label>
              <input
                id="adm-user-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.userMgmt.passwordHint}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="adm-user-role"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {t.userMgmt.platformRole}
              </label>
              <select
                id="adm-user-role"
                value={platformRole}
                onChange={(e) => setPlatformRole(e.target.value as PlatformRole)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="customer">{t.userMgmt.roleCustomer}</option>
                <option value="operator">{t.userMgmt.roleOperator}</option>
                <option value="admin">{t.userMgmt.roleAdmin}</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#5b21b6] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? t.userMgmt.creating : t.userMgmt.addUser}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <input
          type="search"
          aria-label={t.userMgmt.searchPlaceholder}
          placeholder={t.userMgmt.searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-sm rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800"
        />
      </div>

      {loading ? (
        <p className="adm-muted">{t.userMgmt.loadingUsers}</p>
      ) : users.length === 0 ? (
        <p className="adm-muted">{t.userMgmt.noUsers}</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{t.auth.fullName}</th>
                <th>{t.auth.email}</th>
                <th>{t.userMgmt.platformRole}</th>
                <th>{t.userMgmt.status}</th>
                <th>{t.userMgmt.weddingsCount}</th>
                <th>{t.userMgmt.actions}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const primaryRole = u.platformRoles[0] ?? 'customer';
                const isSelf = currentUserId === u.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.fullName}</strong>
                      <div className="adm-subtext">{u.createdAt.slice(0, 10)}</div>
                    </td>
                    <td>
                      <div>{u.email ?? '—'}</div>
                      {u.phone ? <div className="adm-subtext">{u.phone}</div> : null}
                    </td>
                    <td>
                      <select
                        aria-label={`${t.userMgmt.platformRole} ${u.fullName}`}
                        value={primaryRole}
                        onChange={(e) =>
                          void handleRoleChange(u.id, e.target.value as PlatformRole)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="customer">{t.userMgmt.roleCustomer}</option>
                        <option value="operator">{t.userMgmt.roleOperator}</option>
                        <option value="admin">{t.userMgmt.roleAdmin}</option>
                      </select>
                    </td>
                    <td>
                      <span
                        className={
                          u.status === 'active'
                            ? 'inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700'
                            : 'inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700'
                        }
                      >
                        {u.status === 'active'
                          ? t.userMgmt.statusActive
                          : t.userMgmt.statusSuspended}
                      </span>
                    </td>
                    <td>{u.weddingCount}</td>
                    <td>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => void handleToggleStatus(u)}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        {u.status === 'active' ? t.userMgmt.suspend : t.userMgmt.activate}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
