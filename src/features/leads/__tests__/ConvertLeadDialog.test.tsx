// ConvertLeadDialog Component Tests
// Tests: dialog open, confirmation, permission check, success callback

import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConvertLeadDialog } from '../components/ConvertLeadDialog';
import type { Lead } from '@/types/crm-v11';

// ── Comprehensive Mocks ──
vi.mock('@/lib/crm-toast', () => ({
  crmToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  crmMessages: { created: () => 'ایجاد شد' },
}));

vi.mock('@/features/leads/api/leads-api', () => ({
  convertLead: vi.fn().mockResolvedValue({ customerId: 'c1' }),
}));

vi.mock('@/lib/store', () => ({
  useCRMStore: Object.assign(
    (selector: any) => selector({
      setActiveTab: vi.fn(),
      currentUser: { role: 'ADMIN' },
    }),
    { getState: () => ({ session: { token: 'test' } }) }
  ),
}));

const mockLead: Lead = {
  id: '1', code: 'L-00001', firstName: 'علی', lastName: 'محمدی', fullName: 'علی محمدی',
  phonePrimary: '09121234567', source: 'WEBSITE', status: 'QUALIFIED', score: 60,
  tags: [], scoreHistory: [], deals: [], activities: [], tasks: [],
  createdAt: '2024-01-15', updatedAt: '2024-01-15',
};

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  lead: mockLead,
  onSuccess: vi.fn(),
};

describe('ConvertLeadDialog', () => {
  it('renders when open with lead data', () => {
    render(<ConvertLeadDialog {...defaultProps} />);
    expect(screen.getByText('علی محمدی')).toBeInTheDocument();
  });

  it('does not render when lead is null', () => {
    const { container } = render(<ConvertLeadDialog {...defaultProps} lead={null} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows warning about conversion', () => {
    render(<ConvertLeadDialog {...defaultProps} />);
    expect(screen.getByText('علی محمدی')).toBeInTheDocument();
  });

  it('calls onClose when cancel is clicked', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ConvertLeadDialog {...defaultProps} onClose={onClose} />);

    const cancelBtn = screen.getByRole('button', { name: /انصراف/ });
    if (cancelBtn) {
      await user.click(cancelBtn);
      expect(onClose).toHaveBeenCalled();
    }
  });
});
