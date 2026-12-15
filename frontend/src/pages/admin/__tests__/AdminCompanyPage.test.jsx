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

  it('validates 6-digit pincode and email, submits PUT /api/admin/company, and updates CompanyContext live', async () => {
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

    const pincodeInput = screen.getByLabelText(/pincode/i);
    const emailInput = screen.getByLabelText(/contact email/i);
    await user.clear(pincodeInput);
    await user.type(pincodeInput, '123');
    await user.clear(emailInput);
    await user.type(emailInput, 'invalid-email');

    await user.click(screen.getByRole('button', { name: /save company profile/i }));

    expect(screen.getByText(/pincode must be exactly 6 digits/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email address/i)).toBeInTheDocument();
    expect(updateCompanyInfo).not.toHaveBeenCalled();

    await user.clear(pincodeInput);
    await user.type(pincodeInput, '400021');
    await user.clear(emailInput);
    await user.type(emailInput, 'support@reallifecreators.in');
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
});
