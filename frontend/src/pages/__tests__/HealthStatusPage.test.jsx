import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HealthStatusPage from '../HealthStatusPage';
import { fetchHealth } from '../../api/healthApi';

vi.mock('../../api/healthApi', () => ({
  fetchHealth: vi.fn(),
}));

describe('HealthStatusPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading indicator while health request is pending', () => {
    fetchHealth.mockImplementation(() => new Promise(() => {}));

    render(<HealthStatusPage />);

    expect(screen.getByRole('status')).toHaveTextContent(
      /checking api and database connectivity/i
    );
    expect(screen.getByRole('button', { name: /checking/i })).toBeDisabled();
  });

  it('renders healthy API and MySQL UP status with server timestamp', async () => {
    fetchHealth.mockResolvedValue({
      status: 'UP',
      database: 'UP',
      application: 'insurance-domain-api',
      timestamp: '2026-12-14T10:30:00Z',
    });

    render(<HealthStatusPage />);

    expect(await screen.findByText('insurance-domain-api')).toBeInTheDocument();
    expect(screen.getAllByText('UP')).toHaveLength(2);
    expect(screen.getByText('2026-12-14T10:30:00Z')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders degraded state when API returns 503 with DOWN payload', async () => {
    fetchHealth.mockRejectedValue({
      status: 503,
      message: 'Backend service or database is currently unavailable.',
      data: {
        status: 'DOWN',
        database: 'DOWN',
        application: 'insurance-domain-api',
        timestamp: '2026-12-14T10:35:00Z',
      },
    });

    render(<HealthStatusPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/system degraded \/ unreachable/i);
    expect(alert).toHaveTextContent(/backend service or database is currently unavailable/i);
    expect(screen.getAllByText('DOWN')).toHaveLength(2);
  });

  it('renders error fallback when API is completely unreachable', async () => {
    fetchHealth.mockRejectedValue({
      status: 0,
      message: 'Network Error',
      data: null,
    });

    render(<HealthStatusPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/network error/i);
    expect(screen.getAllByText('DOWN')).toHaveLength(2);
  });

  it('re-invokes health check when Re-check Status button is clicked', async () => {
    const user = userEvent.setup();
    fetchHealth
      .mockRejectedValueOnce({
        status: 503,
        message: 'Database offline',
        data: {
          status: 'DOWN',
          database: 'DOWN',
          application: 'insurance-domain-api',
          timestamp: '2026-12-14T10:35:00Z',
        },
      })
      .mockResolvedValueOnce({
        status: 'UP',
        database: 'UP',
        application: 'insurance-domain-api',
        timestamp: '2026-12-14T10:36:00Z',
      });

    render(<HealthStatusPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/database offline/i);

    await user.click(screen.getByRole('button', { name: /re-check status/i }));

    await waitFor(() => {
      expect(fetchHealth).toHaveBeenCalledTimes(2);
      expect(screen.getAllByText('UP')).toHaveLength(2);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
