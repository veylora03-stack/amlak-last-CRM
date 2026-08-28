// Sales Dashboard API Layer
// All API calls for the Sales Dashboard feature
// Uses apiGet + handleApiResponse for type-safe, authenticated requests

import { apiGet, handleApiResponse } from '@/lib/api-client';
import type {
  SalesDashboardResponse,
  LeadStatsResponse,
  DashboardFilter,
} from '../types/dashboard-ui';

// ── Get Sales Dashboard Data ──
// GET /api/sales-dashboard (requires DEAL_REPORT permission)
// Supports date range via query params
export async function getSalesDashboard(
  filter: DashboardFilter = { period: 'month' }
): Promise<SalesDashboardResponse> {
  const searchParams = new URLSearchParams();

  if (filter.period === 'custom' && filter.from && filter.to) {
    searchParams.set('from', filter.from);
    searchParams.set('to', filter.to);
  } else {
    searchParams.set('period', filter.period);
  }

  const url = `/api/sales-dashboard${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const response = await apiGet(url);
  return handleApiResponse<SalesDashboardResponse>(response);
}

// ── Get Lead Stats ──
// GET /api/leads/stats (requires LEAD_READ permission)
// Supports optional date range
export async function getLeadStats(params?: {
  from?: string;
  to?: string;
}): Promise<LeadStatsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.from) searchParams.set('from', params.from);
  if (params?.to) searchParams.set('to', params.to);

  const url = `/api/leads/stats${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const response = await apiGet(url);
  return handleApiResponse<LeadStatsResponse>(response);
}
