// Hook Tests — useLeads, useDeals, usePipeline, useTasks, useActivities, useSalesDashboard
// Tests: loading state, error handling

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

// ── Mock Dependencies ──
const mockApiGet = vi.fn();
const mockHandleApiResponse = vi.fn();

vi.mock('@/lib/api-client', () => ({
  apiGet: (...args: unknown[]) => mockApiGet(...args),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
  handleApiResponse: (...args: unknown[]) => mockHandleApiResponse(...args),
}));

vi.mock('@/lib/crm-toast', () => ({
  crmToast: { success: vi.fn(), error: vi.fn() },
  crmMessages: {
    created: () => 'ایجاد شد',
    updated: () => 'به‌روزرسانی شد',
    deleted: () => 'حذف شد',
    fetchFailed: 'خطا در دریافت',
  },
}));

vi.mock('@/lib/store', () => ({
  useCRMStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) => selector({
      currentUser: { role: 'ADMIN' },
      session: { token: 'test-token' },
      activeTab: 'leads',
    }),
    { getState: () => ({ session: { token: 'test-token' } }) }
  ),
}));

// ── useLeads Hook Tests ──
describe('useLeads', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads leads and updates state', async () => {
    const mockData = {
      data: [{ id: '1', fullName: 'لید تست' }],
      total: 1, page: 1, pageSize: 10, totalPages: 1,
    };
    mockApiGet.mockResolvedValue(mockData);
    mockHandleApiResponse.mockResolvedValue(mockData);

    const { useLeads } = await import('@/features/leads/hooks/use-leads');
    const { result } = renderHook(() => useLeads());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
  });
});

// ── useDeals Hook Tests ──
describe('useDeals', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads deals and updates state', async () => {
    const mockData = {
      data: [{ id: 'd1', title: 'معامله تست' }],
      total: 1, page: 1, pageSize: 10, totalPages: 1,
    };
    mockApiGet.mockResolvedValue(mockData);
    mockHandleApiResponse.mockResolvedValue(mockData);

    const { useDeals } = await import('@/features/deals/hooks/use-deals');
    const { result } = renderHook(() => useDeals());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
  });
});

// ── usePipeline Hook Tests ──
describe('usePipeline', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads pipeline and updates state', async () => {
    const mockData = {
      QUALIFICATION: [], PROPOSAL: [], NEGOTIATION: [],
      CLOSING: [], WON: [], LOST: [],
    };
    mockApiGet.mockResolvedValue(mockData);
    mockHandleApiResponse.mockResolvedValue(mockData);

    const { usePipeline } = await import('@/features/pipeline/hooks/use-pipeline');
    const { result } = renderHook(() => usePipeline());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
  });
});

// ── useTasks Hook Tests ──
describe('useTasks', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads tasks and updates state', async () => {
    const mockData = {
      data: [{ id: 't1', title: 'وظیفه تست' }],
      total: 1, page: 1, pageSize: 10, totalPages: 1,
    };
    mockApiGet.mockResolvedValue(mockData);
    mockHandleApiResponse.mockResolvedValue(mockData);

    const { useTasks } = await import('@/features/tasks/hooks/use-tasks');
    const { result } = renderHook(() => useTasks());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
  });
});

// ── useActivities Hook Tests ──
describe('useActivities', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads activities and updates state', async () => {
    const mockData = {
      data: [{ id: 'a1', subject: 'تماس تست' }],
      total: 1, page: 1, pageSize: 10, totalPages: 1,
    };
    mockApiGet.mockResolvedValue(mockData);
    mockHandleApiResponse.mockResolvedValue(mockData);

    const { useActivities } = await import('@/features/activities/hooks/use-activities');
    const { result } = renderHook(() => useActivities());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
  });
});

// ── useSalesDashboard Hook Tests ──
describe('useSalesDashboard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads dashboard and updates state', async () => {
    const mockData = {
      kpi: { newLeads: 10, activeDeals: 5, pipelineValue: '5000000' },
      funnel: { new: 100, contacted: 70, won: 8 },
      stageDistribution: {},
      leadSources: {},
      consultantPerformance: [],
      period: { from: '2024-01-01', to: '2024-01-31', type: 'month' },
    };
    mockApiGet.mockResolvedValue(mockData);
    mockHandleApiResponse.mockResolvedValue(mockData);

    const { useSalesDashboard } = await import('@/features/dashboard/hooks/use-sales-dashboard');
    const { result } = renderHook(() => useSalesDashboard());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.data).toBeTruthy();
    expect(result.current.error).toBeNull();
  });

  it('handles error state', async () => {
    mockApiGet.mockRejectedValue(new Error('Network error'));

    const { useSalesDashboard } = await import('@/features/dashboard/hooks/use-sales-dashboard');
    const { result } = renderHook(() => useSalesDashboard());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeTruthy();
  });
});
