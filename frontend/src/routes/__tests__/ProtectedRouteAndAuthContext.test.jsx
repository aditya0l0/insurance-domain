import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { AppRoutes } from '../AppRouter';
import { fetchCurrentUser } from '../../api/authApi';
import { fetchPortalOverview } from '../../api/portalApi';

vi.mock('../../api/authApi', () => ({
  login: vi.fn(),
  fetchCurrentUser: vi.fn(),
  fetchSecurityQuestions: vi.fn(),
  changePassword: vi.fn(),
  recoverPassword: vi.fn(),
}));

vi.mock('../../api/portalApi', () => ({
  fetchPortalOverview: vi.fn(),
}));

function renderAppAt(initialPath) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ProtectedRoute and AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('redirects unauthenticated visitors from protected portal routes to /login', async () => {
    renderAppAt('/admin');

    expect(await screen.findByRole('heading', { name: /portal sign in/i })).toBeInTheDocument();
  });

  it('redirects authenticated user without matching role to /unauthorized (403)', async () => {
    window.localStorage.setItem('insurance_auth_token', 'agent-jwt');
    fetchCurrentUser.mockResolvedValue({
      userId: 2,
      username: 'agent001',
      roles: ['ROLE_AGENT'],
      primaryRole: 'ROLE_AGENT',
      active: true,
    });

    renderAppAt('/admin');

    expect(await screen.findByText(/403 access denied/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /return to my portal/i })).toHaveAttribute(
      'href',
      '/agent'
    );
  });

  it('rehydrates matching role via /api/auth/me, renders portal shell, and clears storage on logout', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('insurance_auth_token', 'admin-jwt');
    fetchCurrentUser.mockResolvedValue({
      userId: 1,
      username: 'admin',
      roles: ['ROLE_ADMIN'],
      primaryRole: 'ROLE_ADMIN',
      active: true,
    });
    fetchPortalOverview.mockResolvedValue({
      portal: 'Admin Panel (MLM Blaster)',
      username: 'admin',
      role: 'ROLE_ADMIN',
      message: 'Welcome to the Real Life Administrator Portal.',
      timestamp: '2026-12-14T15:00:00Z',
    });

    renderAppAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /admin panel \(mlm blaster\)/i })
    ).toBeInTheDocument();
    expect(fetchPortalOverview).toHaveBeenCalledWith('admin');

    await user.click(screen.getByRole('button', { name: /logout/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /portal sign in/i })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('insurance_auth_token')).toBeNull();
  });

  it('clears invalid stored token when /api/auth/me fails during hydration', async () => {
    window.localStorage.setItem('insurance_auth_token', 'expired-jwt');
    fetchCurrentUser.mockRejectedValue({
      status: 401,
      message: 'Invalid or expired authentication token',
    });

    renderAppAt('/user');

    expect(await screen.findByRole('heading', { name: /portal sign in/i })).toBeInTheDocument();
    expect(window.localStorage.getItem('insurance_auth_token')).toBeNull();
  });
});
