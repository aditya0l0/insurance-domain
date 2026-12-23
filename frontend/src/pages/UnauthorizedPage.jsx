import { Link, useNavigate } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import { defaultRouteForRole, useAuth } from '../context/AuthContext';

export default function UnauthorizedPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const homeRoute = defaultRouteForRole(user);

  function handleSignOut() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <PublicLayout>
      <section className="mx-auto w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <span className="inline-flex items-center rounded-full bg-rose-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-700">
          403 Access Denied
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          You do not have access to this portal
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {isAuthenticated
            ? `Your current account (${user?.username}) does not have the required role permissions for the requested section.`
            : 'Please sign in with an authorized account to access this section.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated ? (
            <>
              <Link
                to={homeRoute}
                className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Return to My Portal
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Sign In
            </Link>
          )}
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            System Status
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
