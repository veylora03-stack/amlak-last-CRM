// DealTable Component Tests
// Tests: rendering, loading, stage badges

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DealTable } from '../components/DealTable';
import type { Deal } from '@/types/crm-v11';

vi.mock('../components/DealStageBadge', () => ({
  DealStageBadge: ({ stage }: { stage: string }) => (
    <span data-testid="stage-badge">{stage}</span>
  ),
}));

const mockDeals: Deal[] = [
  {
    id: 'd1', code: 'D-00001', title: 'معامله ۱', stage: 'QUALIFICATION',
    value: 5000000, probability: 30, stageHistory: [],
    activities: [], tasks: [],
    customer: { id: 'c1', code: 'C-001', fullName: 'مشتری ۱' },
    assignedUser: { id: 'u1', name: 'مشاور ۱', role: 'CONSULTANT' },
    createdAt: '2024-01-15', updatedAt: '2024-01-15',
  },
  {
    id: 'd2', code: 'D-00002', title: 'معامله ۲', stage: 'PROPOSAL',
    value: 10000000, probability: 50, stageHistory: [],
    activities: [], tasks: [],
    lead: { id: 'l1', code: 'L-001', fullName: 'لید ۱', status: 'NEW', score: 50 },
    createdAt: '2024-01-16', updatedAt: '2024-01-16',
  },
];

const defaultProps = {
  deals: mockDeals,
  total: 2,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  loading: false,
  onView: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onPageChange: vi.fn(),
  canEdit: true,
  canDelete: true,
};

describe('DealTable', () => {
  it('renders deals with correct data', () => {
    render(<DealTable {...defaultProps} />);
    expect(screen.getByText('معامله ۱')).toBeInTheDocument();
    expect(screen.getByText('معامله ۲')).toBeInTheDocument();
  });

  it('shows loading skeleton when loading', () => {
    const { container } = render(<DealTable {...defaultProps} loading={true} />);
    const skeletons = container.querySelectorAll('[class*="animate-pulse"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders deal code column', () => {
    render(<DealTable {...defaultProps} />);
    expect(screen.getByText('D-00001')).toBeInTheDocument();
    expect(screen.getByText('D-00002')).toBeInTheDocument();
  });

  it('renders customer name when available', () => {
    render(<DealTable {...defaultProps} />);
    expect(screen.getByText('مشتری ۱')).toBeInTheDocument();
  });

  it('renders stage badges', () => {
    render(<DealTable {...defaultProps} />);
    const badges = screen.getAllByTestId('stage-badge');
    expect(badges.length).toBe(2);
  });
});
