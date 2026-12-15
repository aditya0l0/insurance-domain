import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminWingsPage from '../AdminWingsPage';
import {
  createWing,
  deleteWing,
  listBranches,
  listWings,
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

  it('lists wings, filters by branch, and handles 409 duplicate wing errors', async () => {
    const user = userEvent.setup();
    createWing.mockRejectedValue({
      status: 409,
      message: "Wing 'A' already exists for branch 'HO001'",
    });

    render(<AdminWingsPage />);
    expect(await screen.findByText('#1')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/filter by branch/i), 'BR001');
    await waitFor(() => {
      expect(listWings).toHaveBeenCalledWith('BR001');
    });

    await user.click(screen.getByRole('button', { name: /\+ add wing/i }));
    await user.selectOptions(screen.getByLabelText(/^branch$/i), 'HO001');
    await user.type(screen.getByLabelText(/wing code/i), 'a');
    await user.click(screen.getByRole('button', { name: /create wing/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /wing 'A' already exists for branch 'HO001'/i
    );
  });

  it('deletes a wing after confirmation', async () => {
    const user = userEvent.setup();
    deleteWing.mockResolvedValue();

    render(<AdminWingsPage />);
    expect(await screen.findByText('#1')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /^delete$/i })[0]);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteWing).toHaveBeenCalledWith(1);
    });
  });
});
