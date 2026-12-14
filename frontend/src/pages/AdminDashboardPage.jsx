import PortalOverviewPanel from '../components/PortalOverviewPanel';

const ADMIN_MODULES = [
  {
    title: 'Master Data & Organization',
    phase: 'Phase 2',
    description: 'Manage branches, wings, TDS slabs, and configurable corporate branding.',
  },
  {
    title: 'Insurance & Investment Plans',
    phase: 'Phase 3',
    description: 'Configure RD, FD, MIS, and DD plan terms, rates, and maturity calculators.',
  },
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
    title: 'Management Reports & Exports',
    phase: 'Phase 13',
    description: 'Run 16+ operational reports with PDF, Excel, and Word export capabilities.',
  },
];

export default function AdminDashboardPage() {
  return <PortalOverviewPanel rolePath="admin" basePath="/admin" moduleCards={ADMIN_MODULES} />;
}
