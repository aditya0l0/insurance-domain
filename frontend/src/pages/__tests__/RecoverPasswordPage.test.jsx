import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RecoverPasswordPage from '../RecoverPasswordPage';
import { fetchSecurityQuestions, recoverPassword } from '../../api/authApi';

vi.mock('../../api/authApi', () => ({
  fetchSecurityQuestions: vi.fn(),
  recoverPassword: vi.fn(),
}));

describe('RecoverPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchSecurityQuestions.mockResolvedValue([
      { questId: 'Q001', question: 'What is the name of your first school?' },
      { questId: 'Q003', question: 'What was the name of your first pet?' },
    ]);
  });

  it('loads security questions and validates password mismatch client-side', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <RecoverPasswordPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('option', { name: /what was the name of your first pet/i })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/username/i), 'user001');
    await user.selectOptions(screen.getByLabelText(/security question/i), 'Q003');
    await user.type(screen.getByLabelText(/security answer/i), 'bruno');
    await user.type(screen.getByLabelText(/^new password$/i), 'NewSecret@123');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Mismatch@123');

    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(recoverPassword).not.toHaveBeenCalled();
  });

  it('submits valid recovery request and displays success message with sign in link', async () => {
    const user = userEvent.setup();
    recoverPassword.mockResolvedValue({
      message: 'Password has been reset successfully. You may now sign in.',
    });

    render(
      <MemoryRouter>
        <RecoverPasswordPage />
      </MemoryRouter>
    );

    await screen.findByRole('option', { name: /what was the name of your first pet/i });

    await user.type(screen.getByLabelText(/username/i), 'user001');
    await user.selectOptions(screen.getByLabelText(/security question/i), 'Q003');
    await user.type(screen.getByLabelText(/security answer/i), 'Bruno');
    await user.type(screen.getByLabelText(/^new password$/i), 'Recovered@789');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Recovered@789');

    await user.click(screen.getByRole('button', { name: /reset password/i }));

    await waitFor(() => {
      expect(recoverPassword).toHaveBeenCalledWith({
        username: 'user001',
        questId: 'Q003',
        securityAnswer: 'Bruno',
        newPassword: 'Recovered@789',
      });
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      /password has been reset successfully/i
    );
    expect(screen.getByRole('link', { name: /return to sign in/i })).toHaveAttribute(
      'href',
      '/login'
    );
  });

  it('displays server error when recovery answer is rejected', async () => {
    const user = userEvent.setup();
    recoverPassword.mockRejectedValue({
      status: 401,
      message: 'Invalid username, security question, or recovery answer',
    });

    render(
      <MemoryRouter>
        <RecoverPasswordPage />
      </MemoryRouter>
    );

    await screen.findByRole('option', { name: /what was the name of your first pet/i });

    await user.type(screen.getByLabelText(/username/i), 'user001');
    await user.selectOptions(screen.getByLabelText(/security question/i), 'Q003');
    await user.type(screen.getByLabelText(/security answer/i), 'wrong');
    await user.type(screen.getByLabelText(/^new password$/i), 'Recovered@789');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Recovered@789');

    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /invalid username, security question, or recovery answer/i
    );
  });
});
