import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPortalOverview } from '../api/portalApi';
import { useAuth } from '../context/AuthContext';

export default function PortalOverviewPanel({ rolePath, basePath, moduleCards = [] }) {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPortalOverview(rolePath);
      setOverview(data);
    } catch (err) {
      setError(err?.message || 'Unable to load portal overview.');
    } finally {
      setLoading(false);
    }
  }, [rolePath]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {overview?.portal || 'Portal Overview'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {overview?.message || 'Loading authenticated workspace overview...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              disabled={loading}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {loading ? 'Refreshing...' : 'Refresh Overview'}
            </button>
            <Link
              to={`${basePath}/change-password`}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              Change Password
            </Link>
          </div>
        </div>

        {loading && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-800"
          >
            Verifying role-protected API endpoint <code>/api/{rolePath}/overview</code>...
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        {!loading && overview && (
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Authenticated User
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900">{overview.username}</p>
              <p className="mt-0.5 text-xs text-slate-500">User ID: {user?.userId ?? '—'}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Verified Role
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{overview.role}</p>
              <p className="mt-0.5 text-xs text-emerald-700">JWT &amp; RBAC verified</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Server Timestamp
              </p>
              <p className="mt-1 font-mono text-xs font-medium text-slate-800">
                {overview.timestamp}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Endpoint: <code>/api/{rolePath}/overview</code>
              </p>
            </div>
          </div>
        )}
      </section>

      {moduleCards.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Scheduled Portal Modules
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {moduleCards.map((card) => (
              <div
                key={card.title}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{card.title}</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {card.phase}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
