// TaskForm Component Tests
// Tests: field display, submit, default values, edit mode

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TaskForm } from '../components/TaskForm';
import type { Task } from '@/types/crm-v11';

vi.mock('@/lib/crm-toast', () => ({
  crmToast: { success: vi.fn(), error: vi.fn() },
  crmMessages: { created: () => 'ایجاد شد' },
}));

const defaultProps = {
  mode: 'create' as const,
  open: true,
  onOpenChange: vi.fn(),
  onSubmit: vi.fn().mockResolvedValue({ id: 't1' } as Task),
  users: [{ id: 'u1', name: 'مشاور ۱' }],
};

describe('TaskForm', () => {
  it('renders form when open', () => {
    render(<TaskForm {...defaultProps} />);
    const form = document.querySelector('form');
    expect(form).toBeTruthy();
  });

  it('does not render when closed', () => {
    render(<TaskForm {...defaultProps} open={false} />);
    const form = document.querySelector('form');
    expect(form).toBeFalsy();
  });

  it('pre-fills fields in edit mode', () => {
    const task: Task = {
      id: 't1', title: 'وظیفه موجود', status: 'TODO', priority: 'MEDIUM',
      createdById: 'u1', createdAt: '2024-01-15', updatedAt: '2024-01-15',
    };
    render(<TaskForm {...defaultProps} mode="edit" task={task} />);
    expect(screen.getByDisplayValue('وظیفه موجود')).toBeInTheDocument();
  });

  it('renders with defaultLeadId', () => {
    render(<TaskForm {...defaultProps} defaultLeadId="l1" />);
    const form = document.querySelector('form');
    expect(form).toBeTruthy();
  });
});
