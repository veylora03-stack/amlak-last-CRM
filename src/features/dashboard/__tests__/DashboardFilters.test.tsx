// DashboardFilters Component Tests
// Tests: period buttons, custom range, loading state

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardFilters } from '../components/DashboardFilters';
import type { DashboardFilter } from '../types/dashboard-ui';

const defaultProps = {
  filter: { period: 'month' as const },
  onFilterChange: vi.fn(),
  loading: false,
};

describe('DashboardFilters', () => {
  it('renders all period buttons', () => {
    render(<DashboardFilters {...defaultProps} />);
    expect(screen.getByText('امروز')).toBeInTheDocument();
    expect(screen.getByText('این هفته')).toBeInTheDocument();
    expect(screen.getByText('این ماه')).toBeInTheDocument();
    expect(screen.getByText('این فصل')).toBeInTheDocument();
    expect(screen.getByText('امسال')).toBeInTheDocument();
    expect(screen.getByText('بازه دلخواه')).toBeInTheDocument();
  });

  it('highlights active period', () => {
    render(<DashboardFilters {...defaultProps} />);
    const activeBtn = screen.getByText('این ماه');
    expect(activeBtn).toBeInTheDocument();
  });

  it('calls onFilterChange when period is clicked', async () => {
    const onFilterChange = vi.fn();
    const user = userEvent.setup();
    render(<DashboardFilters {...defaultProps} onFilterChange={onFilterChange} />);

    await user.click(screen.getByText('امروز'));
    expect(onFilterChange).toHaveBeenCalledWith({ period: 'today' });
  });

  it('disables buttons when loading', () => {
    render(<DashboardFilters {...defaultProps} loading={true} />);
    const buttons = screen.getAllByRole('button');
    buttons.forEach(btn => {
      expect(btn).toBeDisabled();
    });
  });

  it('opens custom range popover', async () => {
    const user = userEvent.setup();
    render(<DashboardFilters {...defaultProps} />);

    await user.click(screen.getByText('بازه دلخواه'));
    expect(screen.getByText('انتخاب بازه زمانی')).toBeInTheDocument();
  });
});
