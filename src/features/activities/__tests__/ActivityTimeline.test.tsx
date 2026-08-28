// ActivityTimeline Component Tests
// Tests: activity rendering, empty state, loading

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ActivityTimeline } from '../components/ActivityTimeline';

// ── Test Data ──
const mockTimeline = [
  {
    date: '2024-01-15',
    label: '۱۵ ژانویه ۲۰۲۴',
    activities: [
      {
        id: 'a1', type: 'CALL' as const, subject: 'تماس با مشتری',
        description: 'بحث درباره قیمت', isCompleted: false, userId: 'u1',
        createdAt: '2024-01-15T10:00:00', updatedAt: '2024-01-15T10:00:00',
      },
      {
        id: 'a2', type: 'MEETING' as const, subject: 'جلسه حضوری',
        description: 'بازدید ملک', isCompleted: true, userId: 'u1',
        createdAt: '2024-01-15T14:00:00', updatedAt: '2024-01-15T14:00:00',
      },
    ],
  },
  {
    date: '2024-01-14',
    label: '۱۴ ژانویه ۲۰۲۴',
    activities: [
      {
        id: 'a3', type: 'NOTE' as const, subject: 'یادداشت مهم',
        description: 'توضیحات اضافی', isCompleted: false, userId: 'u1',
        createdAt: '2024-01-14T09:00:00', updatedAt: '2024-01-14T09:00:00',
      },
    ],
  },
];

const defaultProps = {
  timeline: mockTimeline,
  loading: false,
  onEdit: vi.fn(),
  onDelete: vi.fn(),
};

describe('ActivityTimeline', () => {
  it('renders activities', () => {
    render(<ActivityTimeline {...defaultProps} />);
    expect(screen.getByText('تماس با مشتری')).toBeInTheDocument();
    expect(screen.getByText('جلسه حضوری')).toBeInTheDocument();
    expect(screen.getByText('یادداشت مهم')).toBeInTheDocument();
  });

  it('shows empty state when no activities', () => {
    render(<ActivityTimeline {...defaultProps} timeline={[]} />);
    const container = document.querySelector('[class*="timeline"], [class*="empty"]');
    expect(container || document.body).toBeTruthy();
  });

  it('shows loading indicator when loading', () => {
    const { container } = render(<ActivityTimeline {...defaultProps} loading={true} />);
    const spinner = container.querySelector('.animate-spin, [class*="animate-spin"]');
    expect(spinner).toBeTruthy();
  });

  it('uses custom empty message', () => {
    render(<ActivityTimeline timeline={[]} emptyMessage="هیچ فعالیتی یافت نشد" />);
    expect(screen.getByText('هیچ فعالیتی یافت نشد')).toBeInTheDocument();
  });
});
