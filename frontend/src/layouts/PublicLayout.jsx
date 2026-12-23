import { useCompany } from '../context/CompanyContext';

export default function PublicLayout({ children }) {
  const { company } = useCompany();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 min-w-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-indigo-600 px-2 text-sm font-bold text-white shadow-sm">
              {company.shortName}
            </div>
            <div>
              <p className="text-base font-semibold leading-tight text-slate-900">
                {company.companyName}
              </p>
              <p className="text-xs text-slate-500">{company.tagline}</p>
            </div>
          </div>
          {company.city && (
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {company.city}
              {company.contactPhone ? ` · ${company.contactPhone}` : ''}
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-4xl space-y-1 px-4 sm:px-6">
          <p className="font-medium text-slate-600">{company.footerText}</p>
          <p className="text-[11px] text-slate-400">
            {[company.headOfficeAddress, company.city, company.state, company.pincode]
              .filter(Boolean)
              .join(', ')}
            {company.contactEmail ? ` · ${company.contactEmail}` : ''}
          </p>
        </div>
      </footer>
    </div>
  );
}
