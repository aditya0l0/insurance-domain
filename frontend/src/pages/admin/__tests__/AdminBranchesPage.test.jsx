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
    await user.click(screen.getByRole('button', { name: /create branch/i }));

    expect(screen.getByText(/branch code is required/i)).toBeInTheDocument();
    expect(screen.getByText(/branch name is required/i)).toBeInTheDocument();
    expect(createBranch).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/branch code/i), 'br002');
    await user.type(screen.getByLabelText(/branch name/i), 'Nagpur Branch');
    await user.type(screen.getByLabelText(/city/i), 'Nagpur');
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

  it('displays 409 conflict alert when deleting a branch that owns wings', async () => {
    const user = userEvent.setup();
    deleteBranch.mockRejectedValue({
      status: 409,
      message: "Cannot delete branch 'HO001' because wings are assigned to it.",
    });

    render(<AdminBranchesPage />);
    expect(await screen.findByText('HO001')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: /^delete$/i });
    await user.click(deleteButtons[0]);

    expect(screen.getByRole('dialog')).toHaveTextContent(/delete branch HO001/i);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot delete branch 'HO001' because wings are assigned/i
    );
  });

  it('updates an existing branch', async () => {
    const user = userEvent.setup();
    updateBranch.mockResolvedValue({
      ...SEEDED_BRANCHES[1],
      branchName: 'Pune West Branch',
    });

    render(<AdminBranchesPage />);
    expect(await screen.findByText('BR001')).toBeInTheDocument();

    const editButtons = screen.getAllByRole('button', { name: /^edit$/i });
    await user.click(editButtons[1]);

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
