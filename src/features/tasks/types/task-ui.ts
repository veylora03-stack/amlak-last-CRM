// UI-specific types for Task Management
// TaskStatus aligned with Prisma enum (source of truth: crm-v11.ts)
// No `any` types — strict typing throughout

import type {
  Task,
  TaskStatus,
  TaskPriority,
  TaskFormData,
  UserSummary,
  LeadSummary,
  DealSummary,
  CustomerSummary,
  PropertySummary,
  PaginatedResponse,
} from '@/types/crm-v11';

// ── Re-export core types for convenience ──
export type {
  Task,
  TaskStatus,
  TaskPriority,
  TaskFormData,
  UserSummary,
  LeadSummary,
  DealSummary,
  CustomerSummary,
  PropertySummary,
};

// ── Task List Parameters ──
export interface TaskListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  assignedUserId?: string;
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ── Task List State ──
export interface TaskListState {
  tasks: Task[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
}

// ── Task Detail State ──
export interface TaskDetailState {
  task: Task | null;
  loading: boolean;
  error: string | null;
}

// ── Task Form Mode ──
export type TaskFormMode = 'create' | 'edit';

// ── Task Form State ──
export interface TaskFormState {
  mode: TaskFormMode;
  taskId: string | null;
  open: boolean;
  submitting: boolean;
  error: string | null;
}

// ── Task Filters State ──
export interface TaskFiltersState {
  status: TaskStatus | '';
  priority: TaskPriority | '';
  assignedUserId: string;
  search: string;
}

// ── Task View Tab ──
export type TaskViewTab = 'today' | 'upcoming' | 'overdue' | 'all';

// ── Task List Response ──
export type TaskListResponse = PaginatedResponse<Task>;

// ── Task status display config ──
export const TASK_STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; bgClass: string }> = {
  TODO: {
    label: 'در انتظار',
    color: '#6b7280',
    bgClass: 'bg-gray-500/15 text-gray-400 border-gray-500/30',
  },
  IN_PROGRESS: {
    label: 'در حال انجام',
    color: '#3b82f6',
    bgClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  },
  DONE: {
    label: 'تکمیل شده',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  CANCELLED: {
    label: 'لغو شده',
    color: '#ef4444',
    bgClass: 'bg-red-500/15 text-red-400 border-red-500/30',
  },
};

// ── Task priority display config ──
export const TASK_PRIORITY_CONFIG: Record<TaskPriority, { label: string; color: string; bgClass: string }> = {
  LOW: {
    label: 'کم',
    color: '#6b7280',
    bgClass: 'bg-gray-500/15 text-gray-400 border-gray-500/30',
  },
  MEDIUM: {
    label: 'متوسط',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
  HIGH: {
    label: 'زیاد',
    color: '#f97316',
    bgClass: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  },
  URGENT: {
    label: 'فوری',
    color: '#ef4444',
    bgClass: 'bg-red-500/15 text-red-400 border-red-500/30',
  },
};

export const ALL_TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED'];
export const ALL_TASK_PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
