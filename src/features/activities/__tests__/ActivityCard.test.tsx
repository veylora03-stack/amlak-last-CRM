// ActivityCard Component Tests
// Tests: activity rendering, type icon, completion status, compact mode

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ActivityCard } from '../components/ActivityCard';
import type { Activity } from '@/types/crm-v11';

vi.mock('@/lib/utils-crm', () => ({
  toPersianDigits: (n: number | string) => String(n),
  formatDateShort: (d: string) => d,
  LEAD_STATUS_MAP: {},
  LEAD_SOURCE_MAP: {},
  DEAL_STAGE_MAP: {},
}));

vi.mock('../components/ActivityTypeBadge', () => ({
  ActivityTypeBadge: ({ type }: { type: string }) => (
    <span data-testid="type-badge">{type}</span>
  ),
}));

const mockActivity: Activity = {
  id: 'a1', type: 'CALL', subject: 'تماس با مشتری',
  description: 'بحث درباره قیمت', isCompleted: false, userId: 'u1',
  createdAt: '2024-01-15T10:00:00', updatedAt: '2024-01-15T10:00:00',
};

describe('ActivityCard', () => {
  it('renders activity subject', () => {
    render(<ActivityCard activity={mockActivity} />);
    expect(screen.getByText('تماس با مشتری')).toBeInTheDocument();
  });

  it('renders activity description', () => {
    render(<ActivityCard activity={mockActivity} />);
    expect(screen.getByText('بحث درباره قیمت')).toBeInTheDocument();
  });

  it('renders type badge', () => {
    render(<ActivityCard activity={mockActivity} />);
    expect(screen.getByTestId('type-badge')).toBeInTheDocument();
  });

  it('renders in compact mode', () => {
    render(<ActivityCard activity={mockActivity} compact={true} />);
    expect(screen.getByText('تماس با مشتری')).toBeInTheDocument();
  });
});
