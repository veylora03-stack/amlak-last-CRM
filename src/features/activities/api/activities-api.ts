// Activities API Layer
// All API calls for the Activity Management feature
// Uses apiGet/apiPost/apiPut/apiDelete + handleApiResponse for type-safe, authenticated requests

import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import type { Activity, ActivityType, ActivityFormData, PaginatedResponse } from '@/types/crm-v11';
import type { ActivityListParams, ActivityListResponse, TimelineGroup } from '../types/activity-ui';

// ── Get Activities List (paginated) ──
// GET /api/activities
export async function getActivities(params: ActivityListParams = {}): Promise<ActivityListResponse> {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search) searchParams.set('search', params.search);
  if (params.type) searchParams.set('type', params.type);
  if (params.userId) searchParams.set('userId', params.userId);
  if (params.leadId) searchParams.set('leadId', params.leadId);
  if (params.dealId) searchParams.set('dealId', params.dealId);
  if (params.customerId) searchParams.set('customerId', params.customerId);
  if (params.propertyId) searchParams.set('propertyId', params.propertyId);
  if (params.isCompleted !== undefined) searchParams.set('isCompleted', String(params.isCompleted));
  if (params.startDateFrom) searchParams.set('startDateFrom', params.startDateFrom);
  if (params.startDateTo) searchParams.set('startDateTo', params.startDateTo);
  if (params.sortBy) {
    searchParams.set('sortBy', params.sortBy);
    searchParams.set('sortOrder', params.sortOrder || 'desc');
  }

  const url = `/api/activities${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const response = await apiGet(url);
  const data = await handleApiResponse<ActivityListResponse>(response);

  // Normalize response shape
  if (Array.isArray(data)) {
    return {
      data: (data as unknown as Record<string, unknown>[]).map(normalizeActivity),
      total: data.length,
      page: 1,
      pageSize: data.length,
      totalPages: 1,
    };
  }
  return {
    ...data,
    data: (data.data as unknown as Record<string, unknown>[]).map(normalizeActivity),
  };
}

// ── Get Single Activity ──
// GET /api/activities/[id]
export async function getActivity(id: string): Promise<Activity> {
  const response = await apiGet(`/api/activities/${id}`);
  const data = await handleApiResponse(response);
  return normalizeActivity(data);
}

// ── Create Activity ──
// POST /api/activities
export async function createActivity(data: ActivityFormData): Promise<Activity> {
  const response = await apiPost('/api/activities', data);
  const result = await handleApiResponse(response);
  return normalizeActivity(result);
}

// ── Update Activity ──
// PUT /api/activities/[id]
export async function updateActivity(id: string, data: Partial<ActivityFormData> & { isCompleted?: boolean }): Promise<Activity> {
  const response = await apiPut(`/api/activities/${id}`, data);
  const result = await handleApiResponse(response);
  return normalizeActivity(result);
}

// ── Delete Activity ──
// DELETE /api/activities/[id]
export async function deleteActivity(id: string): Promise<{ message: string; id: string }> {
  const response = await apiDelete(`/api/activities/${id}`);
  return handleApiResponse<{ message: string; id: string }>(response);
}

// ── Get Activity Timeline ──
// GET /api/activities/timeline
export async function getActivityTimeline(
  params: { leadId?: string; dealId?: string; customerId?: string; propertyId?: string; page?: number; pageSize?: number } = {}
): Promise<{ timeline: TimelineGroup[]; total: number }> {
  const searchParams = new URLSearchParams();

  if (params.leadId) searchParams.set('leadId', params.leadId);
  if (params.dealId) searchParams.set('dealId', params.dealId);
  if (params.customerId) searchParams.set('customerId', params.customerId);
  if (params.propertyId) searchParams.set('propertyId', params.propertyId);
  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));

  const url = `/api/activities/timeline${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const response = await apiGet(url);
  const data = await handleApiResponse<{
    timeline: Record<string, unknown[]>;
    total: number;
    page: number;
    pageSize: number;
  }>(response);

  // Convert grouped timeline to TimelineGroup array
  const groups: TimelineGroup[] = Object.entries(data.timeline || {})
    .sort(([a], [b]) => b.localeCompare(a)) // Most recent first
    .map(([dateKey, activities]) => ({
      date: dateKey,
      label: getDateLabel(dateKey),
      activities: (activities as Record<string, unknown>[]).map(normalizeActivity),
    }));

  return { timeline: groups, total: data.total };
}

// ── Normalize API activity response ──
function normalizeActivity(raw: Record<string, unknown>): Activity {
  return {
    id: String(raw.id ?? ''),
    type: (raw.type as ActivityType) ?? 'NOTE',
    subject: String(raw.subject ?? ''),
    description: raw.description ? String(raw.description) : undefined,
    startDate: raw.startDate ? String(raw.startDate) : undefined,
    endDate: raw.endDate ? String(raw.endDate) : undefined,
    duration: raw.duration != null ? Number(raw.duration) : undefined,
    location: raw.location ? String(raw.location) : undefined,
    isCompleted: raw.isCompleted === true || raw.isCompleted === 'true',
    userId: String(raw.userId ?? ''),
    leadId: raw.leadId ? String(raw.leadId) : undefined,
    dealId: raw.dealId ? String(raw.dealId) : undefined,
    customerId: raw.customerId ? String(raw.customerId) : undefined,
    propertyId: raw.propertyId ? String(raw.propertyId) : undefined,
    user: raw.user as Activity['user'],
    lead: raw.lead as Activity['lead'],
    deal: raw.deal as Activity['deal'],
    customer: raw.customer as Activity['customer'],
    property: raw.property as Activity['property'],
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
  };
}

// ── Date label helper ──
function getDateLabel(dateKey: string): string {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  if (dateKey === todayStr) return 'امروز';
  if (dateKey === yesterdayStr) return 'دیروز';

  // Check if within last 7 days
  const date = new Date(dateKey);
  const diffDays = Math.floor((today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) return `${diffDays} روز پیش`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} هفته پیش`;
  return dateKey; // Fallback to raw date
}
