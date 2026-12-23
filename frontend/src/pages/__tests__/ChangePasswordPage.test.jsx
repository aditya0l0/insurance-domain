import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChangePasswordPage from '../ChangePasswordPage';
import { changePassword } from '../../api/authApi';

vi.mock('../../api/authApi', () => ({
  changePassword: vi.fn(),
}));

describe('ChangePasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks invalid submissions client-side (blank, short, same-as-current, mismatch)', async () => {
    const user = userEvent.setup();
    render(<ChangePasswordPage />);

    await user.click(screen.getByRole('button', { name: /update password/i }));
    expect(screen.getByText(/current password is required/i)).toBeInTheDocument();
    expect(screen.getByText(/new password is required/i)).toBeInTheDocument();
    expect(screen.getByText(/please confirm your new password/i)).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/current password/i), 'OldPass@123');
    await user.type(screen.getByLabelText(/^new password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm new password/i), 'other');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(screen.getByText(/^new password must be at least 8 characters\.$/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^new password$/i));
    await user.type(screen.getByLabelText(/^new password$/i), 'OldPass@123');
    await user.clear(screen.getByLabelText(/confirm new password/i));
    await user.type(screen.getByLabelText(/confirm new password/i), 'OldPass@123');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(screen.getByText(/must be different from the current password/i)).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('submits valid password update, resets fields, and displays server errors cleanly', async () => {
    const user = userEvent.setup();
    changePassword.mockResolvedValueOnce({ message: 'Password updated successfully' });

    render(<ChangePasswordPage />);

    await user.type(screen.getByLabelText(/current password/i), 'Admin@123');
    await user.type(screen.getByLabelText(/^new password$/i), 'NewAdmin@456');
    await user.type(screen.getByLabelText(/confirm new password/i), 'NewAdmin@456');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith({
        currentPassword: 'Admin@123',
        newPassword: 'NewAdmin@456',
      });
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/password updated successfully/i);
    expect(screen.getByLabelText(/current password/i)).toHaveValue('');

    changePassword.mockRejectedValueOnce({
      status: 400,
      message: 'Current password is incorrect',
    });

    await user.type(screen.getByLabelText(/current password/i), 'Wrong@123');
    await user.type(screen.getByLabelText(/^new password$/i), 'Another@789');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Another@789');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/current password is incorrect/i);
  });
});
