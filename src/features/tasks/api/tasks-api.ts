// Tasks API Layer
// All API calls for the Task Management feature
// Uses apiGet/apiPost/apiPut/apiDelete + handleApiResponse for type-safe, authenticated requests

import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import type { Task, TaskStatus, TaskPriority, TaskFormData, PaginatedResponse } from '@/types/crm-v11';
import type { TaskListParams, TaskListResponse } from '../types/task-ui';

// ── Get Tasks List (paginated) ──
// GET /api/tasks
export async function getTasks(params: TaskListParams = {}): Promise<TaskListResponse> {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set('page', String(params.page));
  if (params.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params.search) searchParams.set('search', params.search);
  if (params.status) searchParams.set('status', params.status);
  if (params.priority) searchParams.set('priority', params.priority);
  if (params.assignedUserId) searchParams.set('assignedUserId', params.assignedUserId);
  if (params.leadId) searchParams.set('leadId', params.leadId);
  if (params.dealId) searchParams.set('dealId', params.dealId);
  if (params.customerId) searchParams.set('customerId', params.customerId);
  if (params.propertyId) searchParams.set('propertyId', params.propertyId);
  if (params.sortBy) {
    searchParams.set('sortBy', params.sortBy);
    searchParams.set('sortOrder', params.sortOrder || 'asc');
  }

  const url = `/api/tasks${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const response = await apiGet(url);
  const data = await handleApiResponse<TaskListResponse>(response);

  // Normalize response shape
  if (Array.isArray(data)) {
    return {
      data: (data as unknown as Record<string, unknown>[]).map(normalizeTask),
      total: data.length,
      page: 1,
      pageSize: data.length,
      totalPages: 1,
    };
  }
  return {
    ...data,
    data: (data.data as unknown as Record<string, unknown>[]).map(normalizeTask),
  };
}

// ── Get Single Task ──
// GET /api/tasks/[id]
export async function getTask(id: string): Promise<Task> {
  const response = await apiGet(`/api/tasks/${id}`);
  const data = await handleApiResponse(response);
  return normalizeTask(data);
}

// ── Create Task ──
// POST /api/tasks
export async function createTask(data: TaskFormData): Promise<Task> {
  const response = await apiPost('/api/tasks', data);
  const result = await handleApiResponse(response);
  return normalizeTask(result);
}

// ── Update Task ──
// PUT /api/tasks/[id]
export async function updateTask(id: string, data: Partial<TaskFormData>): Promise<Task> {
  const response = await apiPut(`/api/tasks/${id}`, data);
  const result = await handleApiResponse(response);
  return normalizeTask(result);
}

// ── Delete Task ──
// DELETE /api/tasks/[id]
export async function deleteTask(id: string): Promise<{ message: string; id: string }> {
  const response = await apiDelete(`/api/tasks/${id}`);
  return handleApiResponse<{ message: string; id: string }>(response);
}

// ── Complete Task ──
// POST /api/tasks/[id]/complete
export async function completeTask(id: string): Promise<Task> {
  const response = await apiPost(`/api/tasks/${id}/complete`, {});
  const result = await handleApiResponse(response);
  return normalizeTask(result);
}

// ── Assign Task ──
// POST /api/tasks/[id]/assign
export async function assignTask(id: string, assignedUserId: string): Promise<Task> {
  const response = await apiPost(`/api/tasks/${id}/assign`, { assignedUserId });
  const result = await handleApiResponse(response);
  return normalizeTask(result);
}

// ── Normalize API task response ──
function normalizeTask(raw: Record<string, unknown>): Task {
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? ''),
    description: raw.description ? String(raw.description) : undefined,
    status: (raw.status as TaskStatus) ?? 'TODO',
    priority: (raw.priority as TaskPriority) ?? 'MEDIUM',
    dueDate: raw.dueDate ? String(raw.dueDate) : undefined,
    completedAt: raw.completedAt ? String(raw.completedAt) : undefined,
    assignedUserId: raw.assignedUserId ? String(raw.assignedUserId) : undefined,
    createdById: raw.createdById ? String(raw.createdById) : '',
    leadId: raw.leadId ? String(raw.leadId) : undefined,
    dealId: raw.dealId ? String(raw.dealId) : undefined,
    customerId: raw.customerId ? String(raw.customerId) : undefined,
    propertyId: raw.propertyId ? String(raw.propertyId) : undefined,
    assignedUser: raw.assignedUser as Task['assignedUser'],
    createdByUser: (raw.createdBy as Task['createdByUser']) ?? undefined,
    lead: raw.lead as Task['lead'],
    deal: raw.deal as Task['deal'],
    customer: raw.customer as Task['customer'],
    property: raw.property as Task['property'],
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
  };
}
