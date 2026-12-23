import { Link } from 'react-router-dom';
import PortalOverviewPanel from '../components/PortalOverviewPanel';

const MASTER_DATA_LINKS = [
  {
    title: 'Branches',
    to: '/admin/branches',
    description: 'Create, search, update, and safely manage regional branch offices.',
  },
  {
    title: 'Wings',
    to: '/admin/wings',
    description: 'Maintain multi-branch MLM business wing mappings.',
  },
  {
    title: 'TDS Slabs',
    to: '/admin/tds',
    description: 'Configure exact 2-decimal TDS threshold limits and rates.',
  },
  {
    title: 'Insurance Plans',
    to: '/admin/plans',
    description: 'Configure RD, FD, MIS, and Endowment terms, rates, returns, and Active/Inactive lifecycle.',
  },
  {
    title: 'Company Profile',
    to: '/admin/company',
    description: 'Edit corporate name, monogram, contact metadata, and live branding.',
  },
];

const ADMIN_MODULES = [
  {
    title: 'Users, Roles & Audit Logs',
    phase: 'Phase 4',
    description: 'Provision accounts, manage active/inactive status, assign roles, and review audits.',
  },
  {
    title: 'Member & Agent Registration',
    phase: 'Phase 5',
    description: 'Admin-initiated 27-field onboarding, KYC uploads, and automatic IBO code generation.',
  },
  {
    title: 'Collections & Payouts',
    phase: 'Phase 7–9',
    description: 'Record installment collections, print receipts, compute MLM commissions, and Confirm/Undo payouts.',
  },
  {
    title: 'Ranks, Promotions & C.M.D. Awards',
    phase: 'Phase 11',
    description: 'Evaluate 60% RD promotion eligibility and configure data-driven rank/award slabs.',
  },
  {
    title: 'Management Reports & Exports',
    phase: 'Phase 12',
    description: 'Run 16+ operational reports with PDF, Excel, and Word export capabilities.',
  },
];

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <PortalOverviewPanel rolePath="admin" basePath="/admin" moduleCards={ADMIN_MODULES} />

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
          Active Master Data Modules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {MASTER_DATA_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="group rounded-xl border border-indigo-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 hover:shadow"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                  {item.title}
                </h3>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Active
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
