import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminWingsPage from '../AdminWingsPage';
import {
  createWing,
  deleteWing,
  listBranches,
  listWings,
  updateWing,
} from '../../../api/masterDataApi';

vi.mock('../../../api/masterDataApi', () => ({
  listBranches: vi.fn(),
  listWings: vi.fn(),
  createWing: vi.fn(),
  updateWing: vi.fn(),
  deleteWing: vi.fn(),
}));

describe('AdminWingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listBranches.mockResolvedValue([
      { branchCode: 'HO001', branchName: 'Head Office - Mumbai' },
      { branchCode: 'BR001', branchName: 'Pune Regional Branch' },
    ]);
    listWings.mockResolvedValue([
      { wingId: 1, wing: 'A', branchCode: 'HO001', branchName: 'Head Office - Mumbai' },
      { wingId: 2, wing: 'B', branchCode: 'HO001', branchName: 'Head Office - Mumbai' },
    ]);
  });

  it('loads branches once on mount, filters wings by branch, and handles 409 duplicate wing errors', async () => {
    const user = userEvent.setup();
    createWing.mockRejectedValue({
      status: 409,
      message: "Wing 'A' already exists for branch 'HO001'",
    });

    render(<AdminWingsPage />);
    expect(await screen.findByText('#1')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/filter by branch/i), 'BR001');
    await waitFor(() => {
      expect(listWings).toHaveBeenCalledWith(
        'BR001',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });
    expect(listBranches).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /\+ add wing/i }));
    await user.selectOptions(screen.getByLabelText(/^branch/i), 'HO001');
    await user.type(screen.getByLabelText(/wing code/i), 'a');
    await user.click(screen.getByRole('button', { name: /create wing/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /wing 'A' already exists for branch 'HO001'/i
    );
  });

  it('edits and deletes a wing via ConfirmModal', async () => {
    const user = userEvent.setup();
    updateWing.mockResolvedValue({
      wingId: 1,
      wing: 'C',
      branchCode: 'HO001',
      branchName: 'Head Office - Mumbai',
    });
    deleteWing.mockResolvedValue();

    render(<AdminWingsPage />);
    expect(await screen.findByText('#1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit wing A on HO001/i }));
    const wingInput = screen.getByLabelText(/wing code/i);
    await user.clear(wingInput);
    await user.type(wingInput, 'c');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateWing).toHaveBeenCalledWith(1, { branchCode: 'HO001', wing: 'C' });
    });

    await user.click(screen.getByRole('button', { name: /delete wing A on HO001/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/delete wing A on HO001/i);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteWing).toHaveBeenCalledWith(1);
    });
  });
});
