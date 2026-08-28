// SalesKpiCards Component Tests
// Tests: KPI rendering, loading skeleton, percentage change, empty state

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SalesKpiCards } from '../components/SalesKpiCards';
import type { DashboardKPI } from '../types/dashboard-ui';

vi.mock('@/lib/utils-crm', () => ({
  toPersianDigits: (n: number) => String(n),
  formatMoneyShort: (n: number) => `${n / 1000000}M`,
}));

const mockKPI: DashboardKPI = {
  newLeads: 15,
  newLeadsChange: 20,
  activeDeals: 8,
  pipelineValue: '50000000',
  pipelineValueChange: 10,
  wonDeals: 3,
  wonDealsChange: -5,
  wonValue: '30000000',
  winRate: 37,
  winRateChange: 5,
  avgDealValue: '6250000',
  conversionRate: 20,
};

describe('SalesKpiCards', () => {
  it('renders all 6 KPI cards', () => {
    render(<SalesKpiCards kpi={mockKPI} loading={false} />);
    expect(screen.getByText('لید جدید')).toBeInTheDocument();
    expect(screen.getByText('معامله فعال')).toBeInTheDocument();
    expect(screen.getByText('ارزش پایپلاین')).toBeInTheDocument();
    expect(screen.getByText('معاملات موفق')).toBeInTheDocument();
    expect(screen.getByText('نرخ تبدیل')).toBeInTheDocument();
    expect(screen.getByText('میانگین ارزش معامله')).toBeInTheDocument();
  });

  it('shows loading skeleton when loading', () => {
    const { container } = render(<SalesKpiCards kpi={null} loading={true} />);
    const skeletons = container.querySelectorAll('[class*="animate-pulse"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders KPI values', () => {
    render(<SalesKpiCards kpi={mockKPI} loading={false} />);
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('renders percentage change indicators', () => {
    render(<SalesKpiCards kpi={mockKPI} loading={false} />);
    // 20% change should be shown
    expect(screen.getByText('20٪')).toBeInTheDocument();
  });

  it('renders win rate with percentage', () => {
    render(<SalesKpiCards kpi={mockKPI} loading={false} />);
    expect(screen.getByText('37٪')).toBeInTheDocument();
  });

  it('renders with null kpi gracefully', () => {
    render(<SalesKpiCards kpi={null} loading={false} />);
    // Should render dash placeholders
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });
});
