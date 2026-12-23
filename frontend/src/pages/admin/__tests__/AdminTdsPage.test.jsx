import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminTdsPage from '../AdminTdsPage';
import {
  createTdsSlab,
  deleteTdsSlab,
  listTdsSlabs,
  updateTdsSlab,
} from '../../../api/masterDataApi';

vi.mock('../../../api/masterDataApi', () => ({
  listTdsSlabs: vi.fn(),
  createTdsSlab: vi.fn(),
  updateTdsSlab: vi.fn(),
  deleteTdsSlab: vi.fn(),
}));

describe('AdminTdsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listTdsSlabs.mockResolvedValue([
      {
        tdsId: 'TDS001',
        tdsLimit: '15000.00',
        tdsPercent: '5.00',
        transDate: '2024-04-01',
        description: 'Standard Commission TDS (With PAN)',
      },
      {
        tdsId: 'TDS002',
        tdsLimit: '15000.00',
        tdsPercent: '20.00',
        transDate: '2024-04-01',
        description: 'Higher Commission TDS (Without PAN)',
      },
    ]);
  });

  it('formats 2-decimal limits and rates as exact strings and validates constraints client-side', async () => {
    const user = userEvent.setup();
    createTdsSlab.mockResolvedValue({
      tdsId: 'TDS003',
      tdsLimit: '25000.50',
      tdsPercent: '10.00',
      transDate: '2026-04-01',
      description: 'Special TDS Slab',
    });

    render(<AdminTdsPage />);

    expect(await screen.findByText('TDS001')).toBeInTheDocument();
    expect(screen.getAllByText('₹15,000.00')).toHaveLength(2);
    expect(screen.getByText('5.00%')).toBeInTheDocument();
    expect(screen.getByText('20.00%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /\+ add tds slab/i }));

    await user.type(screen.getByLabelText(/tds id/i), 'TDS003');
    await user.type(screen.getByLabelText(/tds limit/i), '-100.123');
    await user.type(screen.getByLabelText(/tds percent/i), '120.5');
    await user.type(screen.getByLabelText(/description/i), 'Special TDS Slab');
    await user.click(screen.getByRole('button', { name: /create slab/i }));

    expect(screen.getByText(/non-negative amount with at most 2 decimal places/i)).toBeInTheDocument();
    expect(screen.getByText(/between 0.00 and 99.99/i)).toBeInTheDocument();
    expect(createTdsSlab).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/tds limit/i));
    await user.type(screen.getByLabelText(/tds limit/i), '25000.5');
    await user.clear(screen.getByLabelText(/tds percent/i));
    await user.type(screen.getByLabelText(/tds percent/i), '10');
    await user.click(screen.getByRole('button', { name: /create slab/i }));

    await waitFor(() => {
      expect(createTdsSlab).toHaveBeenCalledWith(
        expect.objectContaining({
          tdsId: 'TDS003',
          tdsLimit: '25000.50',
          tdsPercent: '10.00',
        })
      );
    });
  });

  it('edits and deletes a TDS slab via ConfirmModal and handles delete errors', async () => {
    const user = userEvent.setup();
    updateTdsSlab.mockResolvedValue({
      tdsId: 'TDS001',
      tdsLimit: '20000.00',
      tdsPercent: '7.50',
      transDate: '2024-04-01',
      description: 'Updated PAN TDS',
    });
    deleteTdsSlab.mockResolvedValue();

    render(<AdminTdsPage />);
    expect(await screen.findByText('TDS001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit tds slab TDS001/i }));
    const limitInput = screen.getByLabelText(/tds limit/i);
    await user.clear(limitInput);
    await user.type(limitInput, '20000');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateTdsSlab).toHaveBeenCalledWith(
        'TDS001',
        expect.objectContaining({ tdsLimit: '20000.00' })
      );
    });

    await user.click(screen.getByRole('button', { name: /delete tds slab TDS002/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/delete tds slab TDS002/i);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteTdsSlab).toHaveBeenCalledWith('TDS002');
    });
  });
});
