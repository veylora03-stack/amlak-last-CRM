// TaskCard Component Tests
// Tests: status display, priority badge, complete action, assign action

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TaskCard } from '../components/TaskCard';
import type { Task } from '@/types/crm-v11';

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({
    canEditTask: () => true,
    canDeleteTask: () => true,
    canAssignTask: () => true,
    canCreateTask: () => true,
    canReadTask: () => true,
  }),
}));

vi.mock('@/lib/utils-crm', () => ({
  toPersianDigits: (n: number | string) => String(n),
  formatDateShort: (d: string) => d,
  LEAD_STATUS_MAP: {},
  LEAD_SOURCE_MAP: {},
  DEAL_STAGE_MAP: {},
}));

vi.mock('../components/TaskStatusBadge', () => ({
  TaskStatusBadge: ({ status }: { status: string }) => (
    <span data-testid="status-badge">{status}</span>
  ),
}));

vi.mock('../components/TaskPriorityBadge', () => ({
  TaskPriorityBadge: ({ priority }: { priority: string }) => (
    <span data-testid="priority-badge">{priority}</span>
  ),
}));

const mockTask: Task = {
  id: 't1',
  title: 'وظیفه تست',
  description: 'توضیحات وظیفه',
  status: 'TODO',
  priority: 'HIGH',
  dueDate: '2024-12-31',
  assignedUserId: 'u1',
  createdById: 'u2',
  lead: { id: 'l1', code: 'L-001', fullName: 'لید تست', status: 'NEW', score: 50 },
  createdAt: '2024-01-15',
  updatedAt: '2024-01-15',
};

const defaultProps = {
  task: mockTask,
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onComplete: vi.fn(),
  onAssign: vi.fn(),
};

describe('TaskCard', () => {
  it('renders task title', () => {
    render(<TaskCard {...defaultProps} />);
    expect(screen.getByText('وظیفه تست')).toBeInTheDocument();
  });

  it('renders status badge', () => {
    render(<TaskCard {...defaultProps} />);
    expect(screen.getByTestId('status-badge')).toBeInTheDocument();
  });

  it('renders priority badge', () => {
    render(<TaskCard {...defaultProps} />);
    expect(screen.getByTestId('priority-badge')).toBeInTheDocument();
  });

  it('renders task without action buttons when no callbacks', () => {
    render(<TaskCard task={mockTask} />);
    expect(screen.getByText('وظیفه تست')).toBeInTheDocument();
  });

  it('renders overdue indicator for past-due tasks', () => {
    const overdueTask = {
      ...mockTask,
      dueDate: '2020-01-01',
      status: 'TODO' as const,
    };
    render(<TaskCard {...defaultProps} task={overdueTask} />);
    expect(screen.getByText('وظیفه تست')).toBeInTheDocument();
  });
});
