import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';

const THEME_STYLES = {
  indigo: {
    brandBg: 'bg-indigo-600',
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    activeNav: 'bg-indigo-50 text-indigo-700 font-semibold',
  },
  emerald: {
    brandBg: 'bg-emerald-600',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    activeNav: 'bg-emerald-50 text-emerald-700 font-semibold',
  },
  sky: {
    brandBg: 'bg-sky-600',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
    activeNav: 'bg-sky-50 text-sky-700 font-semibold',
  },
};

export default function PortalShellLayout({
  portalTitle,
  portalSubtitle,
  roleBadge,
  theme = 'indigo',
  basePath,
  navSections = [],
  upcomingSections = [],
}) {
  const { user, logout } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const styles = THEME_STYLES[theme] || THEME_STYLES.indigo;

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const navLinkClass = ({ isActive }) =>
    `flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
      isActive ? styles.activeNav : 'text-slate-700 hover:bg-slate-100'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden'
        } border-b border-slate-200 bg-white lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r`}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div
            className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-bold text-white shadow-sm ${styles.brandBg}`}
          >
            {company.shortName}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{company.companyName}</p>
            <p className="truncate text-xs text-slate-500">{portalTitle || portalSubtitle}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label={`${portalTitle} navigation`}>
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <NavLink
            to={basePath}
            end
            className={navLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            <span>Overview Dashboard</span>
          </NavLink>
          <NavLink
            to={`${basePath}/change-password`}
            className={navLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            <span>Change Password</span>
          </NavLink>

          {navSections.map((section) => (
            <div key={section.title} className="pt-5">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {section.title}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={navLinkClass}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}

          {upcomingSections.length > 0 && (
            <div className="pt-5">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Upcoming Modules
              </p>
              <ul className="space-y-1">
                {upcomingSections.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-400"
                    title={`Scheduled for ${item.phase}`}
                  >
                    <span>{item.label}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      {item.phase}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <Link to="/" className="font-medium text-slate-600 hover:text-slate-900">
            System Health Status
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex items-center rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
              >
                Menu
              </button>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles.badge}`}
              >
                {roleBadge}
              </span>
              <span className="hidden text-sm font-medium text-slate-700 sm:inline">
                {portalTitle}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-900">{user?.username}</p>
                <p className="text-[11px] text-slate-500">{user?.primaryRole}</p>
              </div>
              <Link
                to={`${basePath}/change-password`}
                className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
              >
                Change Password
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{company.footerText}</span>
            <span className="text-[11px] text-slate-400">
              {company.companyName}
              {company.contactEmail ? ` · ${company.contactEmail}` : ''}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
