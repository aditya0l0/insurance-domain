import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from '../LoginPage';
import { AuthProvider } from '../../context/AuthContext';
import { login as loginApi } from '../../api/authApi';

vi.mock('../../api/authApi', () => ({
  login: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

function renderLoginFlow() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<div>Admin Portal Home</div>} />
          <Route path="/agent" element={<div>Agent Portal Home</div>} />
          <Route path="/user" element={<div>Policyholder Portal Home</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('blocks empty username and password submission client-side', async () => {
    const user = userEvent.setup();
    renderLoginFlow();

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText(/username is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(loginApi).not.toHaveBeenCalled();
  });

  it('clears the password field and renders an error alert on 401', async () => {
    const user = userEvent.setup();
    loginApi.mockRejectedValue({
      status: 401,
      message: 'Invalid username or password',
      fieldErrors: null,
      data: null,
    });

    renderLoginFlow();

    const usernameInput = screen.getByLabelText(/username/i);
    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.type(usernameInput, 'admin');
    await user.type(passwordInput, 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/invalid username or password/i);
    expect(passwordInput).toHaveValue('');
    expect(usernameInput).toHaveValue('admin');
  });

  it('redirects to the authenticated role dashboard on successful login', async () => {
    const user = userEvent.setup();
    loginApi.mockResolvedValue({
      token: 'jwt-token-admin',
      tokenType: 'Bearer',
      expiresAt: '2026-12-15T12:00:00Z',
      user: {
        userId: 1,
        username: 'admin',
        roles: ['ROLE_ADMIN'],
        primaryRole: 'ROLE_ADMIN',
        active: true,
      },
    });

    renderLoginFlow();

    await user.type(screen.getByLabelText(/username/i), 'admin');
    await user.type(screen.getByLabelText(/^password$/i), 'Admin@123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Admin Portal Home')).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('insurance_auth_token')).toBe('jwt-token-admin');
  });
});
