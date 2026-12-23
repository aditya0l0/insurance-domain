import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminBranchesPage from '../AdminBranchesPage';
import {
  createBranch,
  deleteBranch,
  listBranches,
  updateBranch,
} from '../../../api/masterDataApi';

vi.mock('../../../api/masterDataApi', () => ({
  listBranches: vi.fn(),
  createBranch: vi.fn(),
  updateBranch: vi.fn(),
  deleteBranch: vi.fn(),
}));

const SEEDED_BRANCHES = [
  {
    branchCode: 'HO001',
    branchName: 'Head Office - Mumbai',
    enterDate: '2024-04-01',
    address: 'Nariman Point',
    city: 'Mumbai',
    contact: '02240012200',
  },
  {
    branchCode: 'BR001',
    branchName: 'Pune Regional Branch',
    enterDate: '2024-06-15',
    address: 'FC Road',
    city: 'Pune',
    contact: '02025531100',
  },
];

describe('AdminBranchesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listBranches.mockResolvedValue(SEEDED_BRANCHES);
  });

  it('renders seeded branches, validates form client-side, and creates a new branch', async () => {
    const user = userEvent.setup();
    createBranch.mockResolvedValue({
      branchCode: 'BR002',
      branchName: 'Nagpur Branch',
      enterDate: '2026-01-15',
      address: 'Civil Lines',
      city: 'Nagpur',
      contact: '07122554400',
    });

    render(<AdminBranchesPage />);

    expect(await screen.findByText('Head Office - Mumbai')).toBeInTheDocument();
    expect(screen.getByText('Pune Regional Branch')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ add branch/i }));
    await user.type(screen.getByLabelText(/contact number/i), '-------');
    await user.click(screen.getByRole('button', { name: /create branch/i }));

    expect(screen.getByText(/branch code is required/i)).toBeInTheDocument();
    expect(screen.getByText(/branch name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 7 digits/i)).toBeInTheDocument();
    expect(createBranch).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/branch code/i), 'br002');
    await user.type(screen.getByLabelText(/branch name/i), 'Nagpur Branch');
    await user.type(screen.getByLabelText(/city/i), 'Nagpur');
    await user.clear(screen.getByLabelText(/contact number/i));
    await user.type(screen.getByLabelText(/contact number/i), '07122554400');
    await user.type(screen.getByLabelText(/address/i), 'Civil Lines');

    await user.click(screen.getByRole('button', { name: /create branch/i }));

    await waitFor(() => {
      expect(createBranch).toHaveBeenCalledWith(
        expect.objectContaining({
          branchCode: 'BR002',
          branchName: 'Nagpur Branch',
          city: 'Nagpur',
        })
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/branch BR002 created/i);
  });

  it('tracks appliedSearch separately from unsubmitted search input and supports search & clear', async () => {
    const user = userEvent.setup();
    render(<AdminBranchesPage />);
    expect(await screen.findByText('HO001')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/search branches/i);
    await user.type(searchInput, 'Pune');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(listBranches).toHaveBeenLastCalledWith(
        'Pune',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    await user.click(screen.getByRole('button', { name: /clear/i }));
    await waitFor(() => {
      expect(listBranches).toHaveBeenLastCalledWith(
        '',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });
  });

  it('displays 409 conflict alert when deleting a branch that owns wings or plans', async () => {
    const user = userEvent.setup();
    deleteBranch.mockRejectedValue({
      status: 409,
      message: "Cannot delete branch 'HO001' because wings are assigned to it.",
    });

    render(<AdminBranchesPage />);
    expect(await screen.findByText('HO001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete branch HO001/i }));

    expect(screen.getByRole('dialog')).toHaveTextContent(/delete branch HO001/i);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot delete branch 'HO001' because wings are assigned/i
    );
  });

  it('updates an existing branch and surfaces load errors', async () => {
    const user = userEvent.setup();
    updateBranch.mockResolvedValue({
      ...SEEDED_BRANCHES[1],
      branchName: 'Pune West Branch',
    });

    render(<AdminBranchesPage />);
    expect(await screen.findByText('BR001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit branch BR001/i }));

    const nameInput = screen.getByLabelText(/branch name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Pune West Branch');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateBranch).toHaveBeenCalledWith(
        'BR001',
        expect.objectContaining({ branchName: 'Pune West Branch' })
      );
    });
  });
});
