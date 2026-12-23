import PortalShellLayout from './PortalShellLayout';

const ADMIN_NAV_SECTIONS = [
  {
    title: 'Master Data',
    items: [
      { label: 'Branches', to: '/admin/branches' },
      { label: 'Wings', to: '/admin/wings' },
      { label: 'TDS Slabs', to: '/admin/tds' },
      { label: 'Plans', to: '/admin/plans' },
      { label: 'Company Profile', to: '/admin/company' },
    ],
  },
];

const ADMIN_UPCOMING_SECTIONS = [
  { label: 'Users & Rights', phase: 'P4' },
  { label: 'Registration', phase: 'P5' },
  { label: 'Collections', phase: 'P7' },
  { label: 'Downlink Tree', phase: 'P8' },
  { label: 'Payouts', phase: 'P9' },
  { label: 'Promotions & Awards', phase: 'P11' },
  { label: 'Reports', phase: 'P12' },
];

export default function AdminLayout() {
  return (
    <PortalShellLayout
      portalTitle="Admin Panel (MLM Blaster)"
      roleBadge="ROLE_ADMIN"
      theme="indigo"
      basePath="/admin"
      navSections={ADMIN_NAV_SECTIONS}
      upcomingSections={ADMIN_UPCOMING_SECTIONS}
    />
  );
}
