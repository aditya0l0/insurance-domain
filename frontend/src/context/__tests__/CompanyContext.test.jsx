import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CompanyProvider, useCompany } from '../CompanyContext';
import AuthContext from '../AuthContext';
import PublicLayout from '../../layouts/PublicLayout';
import PortalShellLayout from '../../layouts/PortalShellLayout';
import { fetchCompanyInfo } from '../../api/companyApi';

vi.mock('../../api/companyApi', () => ({
  fetchCompanyInfo: vi.fn(),
  updateCompanyInfo: vi.fn(),
}));

function BrandingProbe() {
  const { company, setCompany } = useCompany();
  return (
    <PublicLayout>
      <div data-testid="probe-name">{company.companyName}</div>
      <button
        type="button"
        onClick={() =>
          setCompany({
            ...company,
            companyName: 'Live Brand Financial Ltd',
            shortName: 'LB',
            footerText: '© 2026 Live Brand Financial Ltd',
          })
        }
      >
        Trigger Live Update
      </button>
    </PublicLayout>
  );
}

describe('CompanyContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.title = 'Initial Title';
  });

  it('fetches /api/company, updates document.title and PublicLayout, and propagates setCompany live', async () => {
    const user = userEvent.setup();
    fetchCompanyInfo.mockResolvedValue({
      companyId: 1,
      companyName: 'Real Life Creators India Limited',
      shortName: 'RL',
      tagline: 'Trusted Protection Across India',
      headOfficeAddress: 'Nariman Point',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400021',
      contactPhone: '+91-22-40012200',
      contactEmail: 'support@reallifecreators.in',
      footerText: '© 2026 Real Life Creators India Limited.',
    });

    render(
      <CompanyProvider>
        <BrandingProbe />
      </CompanyProvider>
    );

    await waitFor(() => {
      expect(fetchCompanyInfo).toHaveBeenCalledTimes(1);
      expect(document.title).toBe('Real Life Creators India Limited');
    });

    expect(screen.getByText('Trusted Protection Across India')).toBeInTheDocument();
    expect(screen.getByText('© 2026 Real Life Creators India Limited.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /trigger live update/i }));

    expect(document.title).toBe('Live Brand Financial Ltd');
    expect(screen.getByText('LB')).toBeInTheDocument();
    expect(screen.getByText('© 2026 Live Brand Financial Ltd')).toBeInTheDocument();
  });

  it('falls back cleanly to default branding when API fails', async () => {
    fetchCompanyInfo.mockRejectedValue({
      status: 503,
      message: 'Service Unavailable',
    });

    render(
      <CompanyProvider>
        <BrandingProbe />
      </CompanyProvider>
    );

    await waitFor(() => {
      expect(fetchCompanyInfo).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByTestId('probe-name')).toHaveTextContent('Real Life Creators India Limited');
    expect(screen.getByText('RL')).toBeInTheDocument();
  });

  it('propagates company branding into PortalShellLayout sidebar and footer', async () => {
    fetchCompanyInfo.mockResolvedValue({
      companyId: 1,
      companyName: 'Apex Shield Assurance Ltd',
      shortName: 'ASA',
      tagline: 'Assurance First',
      contactEmail: 'help@apexshield.in',
      footerText: '© 2026 Apex Shield Assurance Ltd.',
    });

    const mockAuth = {
      user: { username: 'admin', primaryRole: 'ROLE_ADMIN', roles: ['ROLE_ADMIN'] },
      logout: vi.fn(),
    };

    render(
      <AuthContext.Provider value={mockAuth}>
        <CompanyProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route
                path="/admin"
                element={
                  <PortalShellLayout
                    portalTitle="Admin Panel (MLM Blaster)"
                    roleBadge="ROLE_ADMIN"
                    basePath="/admin"
                  />
                }
              >
                <Route index element={<div>Dashboard Content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </CompanyProvider>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('ASA')).toBeInTheDocument();
    expect(screen.getByText('Apex Shield Assurance Ltd')).toBeInTheDocument();
    expect(screen.getByText('© 2026 Apex Shield Assurance Ltd.')).toBeInTheDocument();
    expect(screen.getByText(/help@apexshield\.in/i)).toBeInTheDocument();
  });
});
