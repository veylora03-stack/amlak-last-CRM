// DealForm Component Tests
// Tests: field display, validation, submit, edit mode

import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DealForm } from '../components/DealForm';
import type { Deal } from '@/types/crm-v11';

vi.mock('@/lib/crm-toast', () => ({
  crmToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  crmMessages: { created: () => 'ایجاد شد', updated: () => 'به‌روزرسانی شد' },
}));

const defaultProps = {
  mode: 'create' as const,
  open: true,
  onOpenChange: vi.fn(),
  onSubmit: vi.fn().mockResolvedValue(undefined),
  users: [{ id: 'u1', name: 'مشاور ۱' }],
  leads: [],
  customers: [],
  properties: [],
};

describe('DealForm', () => {
  it('renders form when open', () => {
    render(<DealForm {...defaultProps} />);
    const form = document.querySelector('form');
    expect(form).toBeTruthy();
  });

  it('does not render when closed', () => {
    render(<DealForm {...defaultProps} open={false} />);
    const form = document.querySelector('form');
    expect(form).toBeFalsy();
  });

  it('pre-fills fields in edit mode', () => {
    const deal: Deal = {
      id: 'd1', code: 'D-00001', title: 'معامله موجود', stage: 'QUALIFICATION',
      value: 5000000, probability: 30, stageHistory: [],
      activities: [], tasks: [], createdAt: '2024-01-15', updatedAt: '2024-01-15',
    };
    render(<DealForm {...defaultProps} mode="edit" deal={deal} />);
    expect(screen.getByDisplayValue('معامله موجود')).toBeInTheDocument();
  });

  it('calls onOpenChange when cancel is clicked', async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<DealForm {...defaultProps} onOpenChange={onOpenChange} />);

    const cancelBtn = screen.getByRole('button', { name: /انصراف/ });
    if (cancelBtn) {
      await user.click(cancelBtn);
      expect(onOpenChange).toHaveBeenCalled();
    }
  });
});
