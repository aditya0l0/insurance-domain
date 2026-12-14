import PortalShellLayout from './PortalShellLayout';

const AGENT_UPCOMING_SECTIONS = [
  { label: 'Profile', phase: 'P11' },
  { label: 'Plans', phase: 'P3' },
  { label: 'My Networks', phase: 'P8' },
  { label: 'Payouts', phase: 'P9' },
  { label: 'Targets & Awards', phase: 'P10' },
];

export default function AgentLayout() {
  return (
    <PortalShellLayout
      portalTitle="Agent / IBO Portal"
      portalSubtitle="Network & Commissions"
      roleBadge="ROLE_AGENT"
      theme="emerald"
      basePath="/agent"
      upcomingSections={AGENT_UPCOMING_SECTIONS}
    />
  );
}
