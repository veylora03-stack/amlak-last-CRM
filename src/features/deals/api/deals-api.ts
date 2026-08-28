// Deals API Layer
// All API calls for the Deal Management feature
// Uses apiGet/apiPost/apiPut/apiDelete + handleApiResponse for type-safe, authenticated requests

import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import type { Deal, DealStage, DealFormData, DealStats, PaginatedResponse } from '@/types/crm-v11';
import type { DealListParams, DealListResponse, DealHistoryEntry } from '../types/deal-ui';

// ── Get Deals List (paginated) ──
// GET /api/deals
export async function getDeals(params: DealListParams = {}): Promise<DealListResponse> {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search) searchParams.set('search', params.search);
  if (params.stage) searchParams.set('stage', params.stage);
  if (params.leadId) searchParams.set('leadId', params.leadId);
  if (params.customerId) searchParams.set('customerId', params.customerId);
  if (params.propertyId) searchParams.set('propertyId', params.propertyId);
  if (params.assignedUserId) searchParams.set('assignedUserId', params.assignedUserId);
  if (params.isDeleted) searchParams.set('isDeleted', 'true');
  if (params.sortBy) {
    searchParams.set('sortBy', params.sortBy);
    searchParams.set('sortOrder', params.sortOrder || 'desc');
  }

  const url = `/api/deals${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const response = await apiGet(url);
  const data = await handleApiResponse<DealListResponse>(response);

  // Normalize response shape
  if (Array.isArray(data)) {
    return { data: data as unknown as Deal[], total: data.length, page: 1, pageSize: data.length, totalPages: 1 };
  }
  return data;
}

// ── Get Single Deal ──
// GET /api/deals/[id]
export async function getDeal(id: string): Promise<Deal> {
  const response = await apiGet(`/api/deals/${id}`);
  const data = await handleApiResponse(response);
  return normalizeDeal(data);
}

// ── Create Deal ──
// POST /api/deals
export async function createDeal(data: DealFormData): Promise<Deal> {
  const response = await apiPost('/api/deals', {
    ...data,
    value: data.value ? String(data.value) : '0', // BigInt-safe: send as string
  });
  const result = await handleApiResponse(response);
  return normalizeDeal(result);
}

// ── Update Deal ──
// PUT /api/deals/[id]
export async function updateDeal(id: string, data: Partial<DealFormData>): Promise<Deal> {
  const body: Record<string, unknown> = { ...data };
  if (data.value !== undefined) {
    body.value = String(data.value); // BigInt-safe
  }
  const response = await apiPut(`/api/deals/${id}`, body);
  const result = await handleApiResponse(response);
  return normalizeDeal(result);
}

// ── Delete Deal (soft) ──
// DELETE /api/deals/[id]
export async function deleteDeal(id: string): Promise<{ message: string; id: string }> {
  const response = await apiDelete(`/api/deals/${id}`);
  return handleApiResponse<{ message: string; id: string }>(response);
}

// ── Change Deal Stage ──
// POST /api/deals/[id]/stage
export async function changeDealStage(
  id: string,
  stage: DealStage,
  note?: string
): Promise<Deal> {
  const response = await apiPost(`/api/deals/${id}/stage`, {
    stage,
    note: note || undefined,
  });
  const result = await handleApiResponse(response);
  return normalizeDeal(result);
}

// ── Get Deal Stage History ──
// GET /api/deals/[id]/history
export async function getDealHistory(
  id: string,
  page = 1,
  pageSize = 20
): Promise<PaginatedResponse<DealHistoryEntry>> {
  const response = await apiGet(`/api/deals/${id}/history?page=${page}&pageSize=${pageSize}`);
  const data = await handleApiResponse<PaginatedResponse<DealHistoryEntry>>(response);

  // Normalize
  if (Array.isArray(data)) {
    return { data: data as unknown as DealHistoryEntry[], total: data.length, page: 1, pageSize: data.length, totalPages: 1 };
  }
  return data;
}

// ── Get Deal Stats ──
// GET /api/deals/stats (requires DEAL_REPORT permission)
export async function getDealStats(): Promise<DealStats> {
  const response = await apiGet('/api/deals/stats');
  return handleApiResponse<DealStats>(response);
}

// ── Normalize API deal response ──
// Handles BigInt serialization (value comes as string from API)
function normalizeDeal(raw: Record<string, unknown>): Deal {
  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? ''),
    title: String(raw.title ?? ''),
    stage: (raw.stage as DealStage) ?? 'QUALIFICATION',
    value: typeof raw.value === 'string' ? Number(raw.value) : (raw.value as number) ?? 0,
    probability: (raw.probability as number) ?? 0,
    leadId: raw.leadId ? String(raw.leadId) : undefined,
    customerId: raw.customerId ? String(raw.customerId) : undefined,
    propertyId: raw.propertyId ? String(raw.propertyId) : undefined,
    assignedUserId: raw.assignedUserId ? String(raw.assignedUserId) : undefined,
    expectedCloseDate: raw.expectedCloseDate ? String(raw.expectedCloseDate) : undefined,
    closedAt: raw.closedAt ? String(raw.closedAt) : undefined,
    notes: (raw.notes || raw.description) ? String(raw.notes || raw.description || '') : undefined,
    stageHistory: Array.isArray(raw.stageHistory) ? raw.stageHistory as Deal['stageHistory'] : [],
    activities: Array.isArray(raw.activities) ? raw.activities as Deal['activities'] : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks as Deal['tasks'] : [],
    lead: raw.lead as Deal['lead'],
    customer: raw.customer as Deal['customer'],
    property: raw.property as Deal['property'],
    assignedUser: raw.assignedUser as Deal['assignedUser'],
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
  };
}
