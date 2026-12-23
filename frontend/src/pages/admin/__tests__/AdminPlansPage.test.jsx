import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminPlansPage from '../AdminPlansPage';
import { listBranches } from '../../../api/masterDataApi';
import {
  createPlan,
  deletePlan,
  listAdminPlans,
  updatePlan,
  updatePlanStatus,
} from '../../../api/planApi';

vi.mock('../../../api/masterDataApi', () => ({
  listBranches: vi.fn(),
}));

vi.mock('../../../api/planApi', () => ({
  listAdminPlans: vi.fn(),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
  updatePlanStatus: vi.fn(),
  deletePlan: vi.fn(),
}));

const SEEDED_BRANCHES = [
  { branchCode: 'HO001', branchName: 'Head Office - Mumbai' },
  { branchCode: 'BR001', branchName: 'Pune Regional Branch' },
];

const SEEDED_PLANS = [
  {
    planCode: 'RD001',
    planName: 'Secure Future Recurring Deposit',
    planType: 'RD',
    policyPeriod: 5,
    interestRate: '8.50',
    totalAmt: '60000.00',
    returnAmt: '74500.00',
    createdBy: 'admin',
    createdDate: '2024-04-01',
    details: 'Disciplined 5-year recurring deposit plan.',
    status: 'Active',
    branchCode: 'HO001',
    branchName: 'Head Office - Mumbai',
  },
  {
    planCode: 'FD001',
    planName: 'Wealth Shield Fixed Deposit',
    planType: 'FD',
    policyPeriod: 3,
    interestRate: '7.75',
    totalAmt: '100000.00',
    returnAmt: '125090.00',
    createdBy: 'admin',
    createdDate: '2024-04-01',
    details: 'Single lump-sum 3-year fixed deposit.',
    status: 'Inactive',
    branchCode: 'BR001',
    branchName: 'Pune Regional Branch',
  },
];

describe('AdminPlansPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listBranches.mockResolvedValue(SEEDED_BRANCHES);
    listAdminPlans.mockResolvedValue(SEEDED_PLANS);
  });

  it('renders seeded plans with exact 2-decimal formatting and applies filters', async () => {
    const user = userEvent.setup();
    render(<AdminPlansPage />);

    expect(await screen.findByText('Secure Future Recurring Deposit')).toBeInTheDocument();
    expect(screen.getByText('₹60,000.00')).toBeInTheDocument();
    expect(screen.getByText('₹74,500.00')).toBeInTheDocument();
    expect(screen.getByText('8.50%')).toBeInTheDocument();
    expect(screen.getByText('₹1,00,000.00')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/filter by branch/i), 'HO001');
    await user.selectOptions(screen.getByLabelText(/filter by plan type/i), 'RD');
    await user.selectOptions(screen.getByLabelText(/filter by status/i), 'Active');
    await user.type(screen.getByLabelText(/search plans/i), 'Secure');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(listAdminPlans).toHaveBeenLastCalledWith(
        {
          branchCode: 'HO001',
          planType: 'RD',
          status: 'Active',
          search: 'Secure',
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });
    expect(listBranches).toHaveBeenCalledTimes(1);
  });

  it('validates client-side decimal and returnAmt >= totalAmt rules and creates a new plan', async () => {
    const user = userEvent.setup();
    createPlan.mockResolvedValue({
      planCode: 'RD002',
      planName: 'Smart Saver RD',
      planType: 'RD',
      policyPeriod: 5,
      interestRate: '8.25',
      totalAmt: '50000.00',
      returnAmt: '62000.00',
      createdDate: '2026-04-01',
      details: 'Monthly installment recurring savings plan.',
      status: 'Active',
      branchCode: 'HO001',
      branchName: 'Head Office - Mumbai',
    });

    render(<AdminPlansPage />);
    expect(await screen.findByText('RD001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ add plan/i }));

    // Invalid inputs: returnAmt < totalAmt, >2 decimals on rate, short details
    await user.type(screen.getByLabelText(/plan code/i), 'rd002');
    await user.type(screen.getByLabelText(/plan name/i), 'Smart Saver RD');
    await user.type(screen.getByLabelText(/policy period/i), '5');
    await user.type(screen.getByLabelText(/interest rate/i), '8.255');
    await user.type(screen.getByLabelText(/total amount/i), '50000');
    await user.type(screen.getByLabelText(/expected return amount/i), '40000');
    await user.type(screen.getByLabelText(/plan details/i), 'abc');
    await user.click(screen.getByRole('button', { name: /create plan/i }));

    expect(screen.getByText(/at most 2 decimal places/i)).toBeInTheDocument();
    expect(
      screen.getByText(/return amount must be greater than or equal to total amount/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/between 5 and 250 characters/i)).toBeInTheDocument();
    expect(createPlan).not.toHaveBeenCalled();

    // Fix invalid inputs and submit
    await user.clear(screen.getByLabelText(/interest rate/i));
    await user.type(screen.getByLabelText(/interest rate/i), '8.25');
    await user.clear(screen.getByLabelText(/expected return amount/i));
    await user.type(screen.getByLabelText(/expected return amount/i), '62000');
    await user.clear(screen.getByLabelText(/plan details/i));
    await user.type(
      screen.getByLabelText(/plan details/i),
      'Monthly installment recurring savings plan.'
    );
    await user.click(screen.getByRole('button', { name: /create plan/i }));

    await waitFor(() => {
      expect(createPlan).toHaveBeenCalledWith(
        expect.objectContaining({
          planCode: 'RD002',
          planType: 'RD',
          policyPeriod: 5,
          interestRate: '8.25',
          totalAmt: '50000.00',
          returnAmt: '62000.00',
          branchCode: 'HO001',
        })
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/plan RD002 created/i);
  });

  it('edits a plan, toggles Active/Inactive status, and deletes via ConfirmModal', async () => {
    const user = userEvent.setup();
    updatePlan.mockResolvedValue({ ...SEEDED_PLANS[0], planName: 'Secure Future RD Plus' });
    updatePlanStatus.mockResolvedValue({ ...SEEDED_PLANS[0], status: 'Inactive' });
    deletePlan.mockResolvedValue();

    render(<AdminPlansPage />);
    expect(await screen.findByText('RD001')).toBeInTheDocument();

    // Edit
    await user.click(screen.getByRole('button', { name: /edit plan RD001/i }));
    const nameInput = screen.getByLabelText(/plan name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Secure Future RD Plus');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updatePlan).toHaveBeenCalledWith(
        'RD001',
        expect.objectContaining({ planName: 'Secure Future RD Plus' })
      );
    });

    // Quick toggle status
    await user.click(screen.getByRole('button', { name: /deactivate plan RD001/i }));
    await waitFor(() => {
      expect(updatePlanStatus).toHaveBeenCalledWith('RD001', 'Inactive');
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/plan RD001 marked Inactive/i);

    // Delete via ConfirmModal
    await user.click(screen.getByRole('button', { name: /delete plan FD001/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/delete plan FD001/i);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deletePlan).toHaveBeenCalledWith('FD001');
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/plan FD001 deleted/i);
  });

  it('surfaces 409 conflict errors and server fieldErrors clearly', async () => {
    const user = userEvent.setup();
    createPlan.mockRejectedValue({
      status: 409,
      message: "Plan code 'RD001' already exists",
      fieldErrors: { planCode: 'Duplicate plan code' },
    });

    render(<AdminPlansPage />);
    expect(await screen.findByText('RD001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ add plan/i }));
    await user.type(screen.getByLabelText(/plan code/i), 'RD001');
    await user.type(screen.getByLabelText(/plan name/i), 'Duplicate RD Plan');
    await user.type(screen.getByLabelText(/policy period/i), '5');
    await user.type(screen.getByLabelText(/interest rate/i), '8.50');
    await user.type(screen.getByLabelText(/total amount/i), '60000');
    await user.type(screen.getByLabelText(/expected return amount/i), '74500');
    await user.type(screen.getByLabelText(/plan details/i), 'Duplicate test details.');
    await user.click(screen.getByRole('button', { name: /create plan/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/plan code 'RD001' already exists/i);
    expect(screen.getByText(/duplicate plan code/i)).toBeInTheDocument();
  });
});
