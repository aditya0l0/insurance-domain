import { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchHealth } from '../api/healthApi';
import StatusBadge from '../components/StatusBadge';
import PublicLayout from '../layouts/PublicLayout';
import AuthContext, { defaultRouteForRole } from '../context/AuthContext';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}

export default function HealthStatusPage() {
  const auth = useContext(AuthContext);
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const portalTarget = isAuthenticated ? defaultRouteForRole(auth?.user) : '/login';

  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch (err) {
      if (err?.data && (err.data.status || err.data.database)) {
        setHealth(err.data);
      } else {
        setHealth(null);
      }
      setError(
        err?.message ||
          'Unable to verify system health. The backend API or MySQL database may be offline.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const apiStatus = loading ? 'CHECKING' : health?.status || 'DOWN';
  const dbStatus = loading ? 'CHECKING' : health?.database || 'DOWN';

  return (
    <PublicLayout>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              System Health Status
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Live connectivity probe across the Spring Boot REST API and MySQL 8 database.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={portalTarget}
              className="inline-flex items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              {isAuthenticated ? 'Go to Portal' : 'Portal Sign In'}
            </Link>
            <button
              type="button"
              onClick={loadHealth}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Checking...' : 'Re-check Status'}
            </button>
          </div>
        </div>

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-4 text-sm text-indigo-800"
          >
            <svg
              className="h-5 w-5 animate-spin text-indigo-600"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
            <span>Checking API and database connectivity...</span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800"
          >
            <p className="font-semibold">System Degraded / Unreachable</p>
            <p className="mt-1">{error}</p>
          </div>
        )}

        {!loading && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Backend API</span>
                <StatusBadge status={apiStatus} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Service:{' '}
                <span className="font-mono text-slate-700">
                  {health?.application || 'insurance-domain-api'}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">MySQL Database</span>
                <StatusBadge status={dbStatus} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Engine: <span className="font-mono text-slate-700">MySQL 8.x (InnoDB)</span>
              </p>
            </div>
          </div>
        )}

        {!loading && health?.timestamp && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>
              Last server check:{' '}
              <time dateTime={health.timestamp} className="font-medium text-slate-700">
                {formatTimestamp(health.timestamp)}
              </time>
            </span>
            <span className="font-mono text-slate-400">{health.timestamp}</span>
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
