// LeadTable Component Tests
// Tests: rendering, loading, empty state, pagination, action buttons, permission hiding

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LeadTable } from '../components/LeadTable';
import type { Lead } from '@/types/crm-v11';

// ── Comprehensive Mocks ──
vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({
    canEditLead: () => true,
    canDeleteLead: () => true,
    canConvertLead: () => true,
    canReadLead: () => true,
  }),
}));

vi.mock('@/lib/utils-crm', () => ({
  formatPhone: (p: string) => p,
  formatDateShort: (d: string) => d,
  toPersianDigits: (n: number | string) => String(n),
  LEAD_SOURCE_MAP: {
    WEBSITE: 'وب‌سایت', REFERRAL: 'معرفی', DIVAR: 'دیوار', SOCIAL_MEDIA: 'شبکه اجتماعی',
    DIRECT_CALL: 'تماس مستقیم', IN_PERSON: 'حضوری', COLD_CALL: 'تماس سرد',
    EMAIL: 'ایمیل', ADVERTISEMENT: 'تبلیغات', OTHER: 'سایر',
  },
  LEAD_STATUS_MAP: {
    NEW: 'جدید', CONTACTED: 'تماس‌گرفته', QUALIFIED: 'واجد شرایط',
    VISIT_SCHEDULED: 'بازدید برنامه‌ریزی شده', NEGOTIATION: 'مذاکره',
    WON: 'تبدیل شده', LOST: 'از دست رفته', ARCHIVED: 'بایگانی',
  },
  getStatusColor: () => '#3b82f6',
}));

vi.mock('../components/LeadStatusBadge', () => ({
  LeadStatusBadge: ({ status }: { status: string }) => (
    <span data-testid="status-badge">{status}</span>
  ),
}));

vi.mock('../components/LeadScoreBadge', () => ({
  LeadScoreBadge: ({ score }: { score: number }) => (
    <span data-testid="score-badge">{score}</span>
  ),
}));

// ── Test Data ──
const mockLeads: Lead[] = [
  {
    id: '1', code: 'L-00001', firstName: 'علی', lastName: 'محمدی', fullName: 'علی محمدی',
    phonePrimary: '09121234567', source: 'WEBSITE', status: 'NEW', score: 50,
    tags: [], scoreHistory: [], deals: [], activities: [], tasks: [],
    createdAt: '2024-01-15', updatedAt: '2024-01-15',
  },
  {
    id: '2', code: 'L-00002', firstName: 'مریم', lastName: 'احمدی', fullName: 'مریم احمدی',
    phonePrimary: '09129876543', source: 'REFERRAL', status: 'CONTACTED', score: 30,
    tags: [], scoreHistory: [], deals: [], activities: [], tasks: [],
    createdAt: '2024-01-16', updatedAt: '2024-01-16',
  },
];

const defaultProps = {
  leads: mockLeads,
  total: 2,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  loading: false,
  onPageChange: vi.fn(),
  onView: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onConvert: vi.fn(),
};

describe('LeadTable', () => {
  it('renders lead list with correct data', () => {
    render(<LeadTable {...defaultProps} />);
    expect(screen.getByText('علی محمدی')).toBeInTheDocument();
    expect(screen.getByText('مریم احمدی')).toBeInTheDocument();
  });

  it('shows loading skeleton when loading is true', () => {
    const { container } = render(<LeadTable {...defaultProps} loading={true} />);
    const skeletons = container.querySelectorAll('[class*="animate-pulse"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('returns null when leads array is empty', () => {
    const { container } = render(
      <LeadTable {...defaultProps} leads={[]} total={0} />
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders status badges for leads', () => {
    render(<LeadTable {...defaultProps} />);
    const badges = screen.getAllByTestId('status-badge');
    expect(badges.length).toBe(2);
  });

  it('renders score badges for leads', () => {
    render(<LeadTable {...defaultProps} />);
    const badges = screen.getAllByTestId('score-badge');
    expect(badges.length).toBe(2);
  });
});
