import PortalOverviewPanel from '../components/PortalOverviewPanel';

const AGENT_MODULES = [
  {
    title: 'My Networks (Downlink Tree)',
    phase: 'Phase 8',
    description: 'Inspect your multi-level MLM agent genealogy tree and wing business totals.',
  },
  {
    title: 'Confirmed Payouts & TDS',
    phase: 'Phase 9',
    description: 'Review confirmed Group/Spill commissions, TDS deductions, and income vouchers.',
  },
  {
    title: 'Targets, Ranks & C.M.D. Awards',
    phase: 'Phase 11',
    description: 'Track rank promotion quotas, 60% RD qualification progress, and award milestones.',
  },
  {
    title: 'IBO Profile & Active Plans',
    phase: 'Phase 13',
    description: 'Update contact/PAN details and reference active insurance and investment plans.',
  },
];

export default function AgentDashboardPage() {
  return <PortalOverviewPanel rolePath="agent" basePath="/agent" moduleCards={AGENT_MODULES} />;
}
