// ==================== Leads API Layer ====================
// All API calls for the Lead Management feature
// Uses the existing apiGet/apiPost/apiPut/apiPatch/apiDelete + handleApiResponse
// No `any` types — fully typed
// Hash and encrypted fields are excluded (server handles them)

import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import type { Lead, LeadFormData, LeadStatus, LeadSource, LeadTag, LeadScoreHistory } from '@/types/crm-v11';
import type { LeadListParams, LeadListResponse } from '../types/lead-ui';

// ── GET /api/leads — List leads with pagination, search, filters ──

export async function getLeads(params: LeadListParams = {}): Promise<LeadListResponse> {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search) {
    searchParams.set('search', params.search);
    if (params.searchBy) searchParams.set('searchBy', params.searchBy);
  }
  if (params.status) searchParams.set('status', params.status);
  if (params.source) searchParams.set('source', params.source);
  if (params.assignedUserId) searchParams.set('assignedUserId', params.assignedUserId);
  if (params.regionId) searchParams.set('regionId', params.regionId);
  if (params.minScore !== undefined && params.minScore !== '') searchParams.set('minScore', String(params.minScore));
  if (params.maxScore !== undefined && params.maxScore !== '') searchParams.set('maxScore', String(params.maxScore));
  if (params.tag) searchParams.set('tag', params.tag);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  const query = searchParams.toString();
  const url = `/api/leads${query ? `?${query}` : ''}`;

  const response = await apiGet(url);
  const data = await handleApiResponse<LeadListResponse>(response);

  // Normalize: API may return { data, total, page, pageSize, totalPages } directly
  // or wrap it as { data: { data, total, ... } }
  if (data && typeof data === 'object' && 'data' in data && Array.isArray(data.data)) {
    return data as LeadListResponse;
  }
  // Fallback: if the response is already a flat array (shouldn't happen with our API)
  if (Array.isArray(data)) {
    return { data: data as Lead[], total: data.length, page: 1, pageSize: data.length, totalPages: 1 };
  }
  // Unexpected shape — return empty
  return { data: [], total: 0, page: 1, pageSize: 20, totalPages: 0 };
}

// ── GET /api/leads/[id] — Get single lead with relations ──

export async function getLead(id: string): Promise<Lead> {
  const response = await apiGet(`/api/leads/${id}`);
  return handleApiResponse<Lead>(response);
}

// ── POST /api/leads — Create a new lead ──

export async function createLead(data: LeadFormData): Promise<Lead> {
  const response = await apiPost('/api/leads', data);
  return handleApiResponse<Lead>(response);
}

// ── PUT /api/leads/[id] — Update a lead ──

export async function updateLead(id: string, data: Partial<LeadFormData>): Promise<Lead> {
  const response = await apiPut(`/api/leads/${id}`, data);
  return handleApiResponse<Lead>(response);
}

// ── DELETE /api/leads/[id] — Soft delete a lead ──

export async function deleteLead(id: string): Promise<{ message: string; id: string }> {
  const response = await apiDelete(`/api/leads/${id}`);
  return handleApiResponse<{ message: string; id: string }>(response);
}

// ── POST /api/leads/[id]/convert — Convert lead to customer ──

export interface ConvertLeadResult {
  lead: Lead;
  customer: { id: string; code: string; fullName: string };
}

export async function convertLead(id: string): Promise<ConvertLeadResult> {
  const response = await apiPost(`/api/leads/${id}/convert`, {});
  return handleApiResponse<ConvertLeadResult>(response);
}

// ── POST /api/leads/[id]/status — Change lead status ──

export async function updateLeadStatus(id: string, status: LeadStatus): Promise<Lead> {
  const response = await apiPost(`/api/leads/${id}/status`, { status });
  return handleApiResponse<Lead>(response);
}

// ── POST /api/leads/[id]/score — Manual score adjustment ──

export async function updateLeadScore(id: string, score: number, reason?: string): Promise<{ id: string; code: string; score: number }> {
  const response = await apiPost(`/api/leads/${id}/score`, { score, reason });
  return handleApiResponse<{ id: string; code: string; score: number }>(response);
}

// ── POST /api/leads/[id]/tags — Add a tag to a lead ──

export async function addLeadTag(id: string, tag: string): Promise<LeadTag> {
  const response = await apiPost(`/api/leads/${id}/tags`, { tag });
  return handleApiResponse<LeadTag>(response);
}

// ── DELETE /api/leads/[id]/tags — Remove a tag from a lead ──

export async function removeLeadTag(leadId: string, tagId: string): Promise<{ message: string; id: string }> {
  const response = await apiDelete(`/api/leads/${leadId}/tags?tagId=${tagId}`);
  return handleApiResponse<{ message: string; id: string }>(response);
}
