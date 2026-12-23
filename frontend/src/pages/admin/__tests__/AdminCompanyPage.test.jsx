import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminCompanyPage from '../AdminCompanyPage';
import { CompanyProvider } from '../../../context/CompanyContext';
import { fetchCompanyInfo, updateCompanyInfo } from '../../../api/companyApi';

vi.mock('../../../api/companyApi', () => ({
  fetchCompanyInfo: vi.fn(),
  updateCompanyInfo: vi.fn(),
}));

const SEEDED_COMPANY = {
  companyId: 1,
  companyName: 'Real Life Creators India Limited',
  shortName: 'RL',
  tagline: 'Trusted Insurance & Investment Solutions Across India',
  headOfficeAddress: '4th Floor, Corporate Arcade, Nariman Point',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400021',
  contactPhone: '+91-22-40012200',
  contactEmail: 'support@reallifecreators.in',
  websiteUrl: 'https://www.reallifecreators.in',
  cinNumber: 'U66010MH2012PLC234567',
  panNumber: 'AABCR1234F',
  footerText: '© 2026 Real Life Creators India Limited. All rights reserved.',
};

describe('AdminCompanyPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchCompanyInfo.mockResolvedValue(SEEDED_COMPANY);
  });

  it('deduplicates GET /api/company, validates pincode/email/websiteUrl/PAN/CIN, and updates CompanyContext live', async () => {
    const user = userEvent.setup();
    updateCompanyInfo.mockResolvedValue({
      ...SEEDED_COMPANY,
      companyName: 'Real Life Creators Financial Ltd',
      shortName: 'RLC',
      tagline: 'Securing Futures Nationwide',
    });

    render(
      <CompanyProvider>
        <AdminCompanyPage />
      </CompanyProvider>
    );

    const companyNameInput = await screen.findByLabelText(/company name/i);
    expect(companyNameInput).toHaveValue('Real Life Creators India Limited');
    expect(fetchCompanyInfo).toHaveBeenCalledTimes(1);

    const pincodeInput = screen.getByLabelText(/pincode/i);
    const emailInput = screen.getByLabelText(/contact email/i);
    const websiteInput = screen.getByLabelText(/website url/i);
    const cinInput = screen.getByLabelText(/cin number/i);
    const panInput = screen.getByLabelText(/pan number/i);

    await user.clear(pincodeInput);
    await user.type(pincodeInput, '123');
    await user.clear(emailInput);
    await user.type(emailInput, 'invalid-email');
    await user.clear(websiteInput);
    await user.type(websiteInput, 'javascript:alert(1)');
    await user.clear(cinInput);
    await user.type(cinInput, 'BAD-CIN');
    await user.clear(panInput);
    await user.type(panInput, 'BADPAN');

    await user.click(screen.getByRole('button', { name: /save company profile/i }));

    expect(screen.getByText(/pincode must be exactly 6 digits/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/valid http:\/\/ or https:\/\/ url/i)).toBeInTheDocument();
    expect(screen.getByText(/21-character indian cin format/i)).toBeInTheDocument();
    expect(screen.getByText(/10-character indian pan format/i)).toBeInTheDocument();
    expect(updateCompanyInfo).not.toHaveBeenCalled();

    await user.clear(pincodeInput);
    await user.type(pincodeInput, '400021');
    await user.clear(emailInput);
    await user.type(emailInput, 'support@reallifecreators.in');
    await user.clear(websiteInput);
    await user.type(websiteInput, 'https://www.reallifecreators.in');
    await user.clear(cinInput);
    await user.type(cinInput, 'U66010MH2012PLC234567');
    await user.clear(panInput);
    await user.type(panInput, 'AABCR1234F');
    await user.clear(companyNameInput);
    await user.type(companyNameInput, 'Real Life Creators Financial Ltd');
    await user.clear(screen.getByLabelText(/short name/i));
    await user.type(screen.getByLabelText(/short name/i), 'RLC');

    await user.click(screen.getByRole('button', { name: /save company profile/i }));

    await waitFor(() => {
      expect(updateCompanyInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          companyName: 'Real Life Creators Financial Ltd',
          shortName: 'RLC',
          pincode: '400021',
        })
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/company profile saved/i);
    expect(document.title).toBe('Real Life Creators Financial Ltd');
  });

  it('disables/hides form with Retry button when initial load fails and recovers cleanly on Retry', async () => {
    const user = userEvent.setup();
    fetchCompanyInfo
      .mockRejectedValueOnce({ status: 503, message: 'Database unavailable' })
      .mockResolvedValueOnce(SEEDED_COMPANY);

    render(
      <CompanyProvider>
        <AdminCompanyPage />
      </CompanyProvider>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/database unavailable/i);
    expect(screen.queryByRole('button', { name: /save company profile/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByLabelText(/company name/i)).toHaveValue(
      'Real Life Creators India Limited'
    );
    expect(screen.getByRole('button', { name: /save company profile/i })).toBeInTheDocument();
  });
});
