import PortalShellLayout from './PortalShellLayout';

const USER_UPCOMING_SECTIONS = [
  { label: 'Profile', phase: 'P13' },
  { label: 'My Policies', phase: 'P13' },
  { label: 'Receipts', phase: 'P7' },
  { label: 'Certificates', phase: 'P6' },
  { label: 'Plans', phase: 'P13' },
];

export default function UserLayout() {
  return (
    <PortalShellLayout
      portalTitle="Policyholder Portal"
      roleBadge="ROLE_USER"
      theme="sky"
      basePath="/user"
      upcomingSections={USER_UPCOMING_SECTIONS}
    />
  );
}
