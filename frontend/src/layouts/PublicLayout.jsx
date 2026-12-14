export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-sm">
              RL
            </div>
            <div>
              <p className="text-base font-semibold leading-tight text-slate-900">
                Real Life Insurance Portal
              </p>
              <p className="text-xs text-slate-500">
                Insurance Domain &amp; MLM Platform
              </p>
            </div>
          </div>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            Phase 1 &middot; Auth &amp; RBAC
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        Spring Boot 3 &middot; MySQL 8 &middot; React 18 + Vite + Tailwind CSS
      </footer>
    </div>
  );
}
