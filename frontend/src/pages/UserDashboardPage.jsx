import PortalOverviewPanel from '../components/PortalOverviewPanel';

const USER_MODULES = [
  {
    title: 'My Policies & Installments',
    phase: 'Phase 12',
    description: 'Check policy commencement dates, maturity amounts, and upcoming installment status.',
  },
  {
    title: 'Receipts & Policy Certificates',
    phase: 'Phase 6–7',
    description: 'Download official payment receipts and printable policy certificates.',
  },
  {
    title: 'Profile & Active Plans',
    phase: 'Phase 3 & 12',
    description: 'Manage your policyholder contact profile and explore available savings plans.',
  },
];

export default function UserDashboardPage() {
  return <PortalOverviewPanel rolePath="user" basePath="/user" moduleCards={USER_MODULES} />;
}
