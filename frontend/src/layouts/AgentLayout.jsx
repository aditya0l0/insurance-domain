import PortalShellLayout from './PortalShellLayout';

const AGENT_UPCOMING_SECTIONS = [
  { label: 'Profile', phase: 'P13' },
  { label: 'Plans', phase: 'P13' },
  { label: 'My Networks', phase: 'P8' },
  { label: 'Payouts', phase: 'P9' },
  { label: 'Targets & Awards', phase: 'P11' },
];

export default function AgentLayout() {
  return (
    <PortalShellLayout
      portalTitle="Agent / IBO Portal"
      roleBadge="ROLE_AGENT"
      theme="emerald"
      basePath="/agent"
      upcomingSections={AGENT_UPCOMING_SECTIONS}
    />
  );
}
