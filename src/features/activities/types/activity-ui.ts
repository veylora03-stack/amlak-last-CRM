// UI-specific types for Activity Management
// ActivityType and TaskStatus are now aligned with Prisma enum (source of truth: crm-v11.ts)
// No `any` types — strict typing throughout

import type {
  Activity,
  ActivityType,
  ActivityFormData,
  UserSummary,
  LeadSummary,
  DealSummary,
  CustomerSummary,
  PropertySummary,
  PaginatedResponse,
} from '@/types/crm-v11';

// ── Re-export core types for convenience ──
export type {
  Activity,
  ActivityType,
  ActivityFormData,
  UserSummary,
  LeadSummary,
  DealSummary,
  CustomerSummary,
  PropertySummary,
};

// ── Activity List Parameters ──
export interface ActivityListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  type?: ActivityType | '';
  userId?: string;
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
  isCompleted?: boolean;
  startDateFrom?: string;
  startDateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ── Activity List State ──
export interface ActivityListState {
  activities: Activity[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
}

// ── Activity Detail State ──
export interface ActivityDetailState {
  activity: Activity | null;
  loading: boolean;
  error: string | null;
}

// ── Activity Form Mode ──
export type ActivityFormMode = 'create' | 'edit';

// ── Activity Form State ──
export interface ActivityFormState {
  mode: ActivityFormMode;
  activityId: string | null;
  open: boolean;
  submitting: boolean;
  error: string | null;
}

// ── Activity Filters State ──
export interface ActivityFiltersState {
  type: ActivityType | '';
  userId: string;
  search: string;
  startDateFrom: string;
  startDateTo: string;
}

// ── Activity Target Type ──
export type ActivityTargetType = 'lead' | 'deal' | 'customer' | 'property';

// ── Timeline Group ──
export interface TimelineGroup {
  date: string; // YYYY-MM-DD
  label: string; // Persian label like "امروز", "دیروز", etc.
  activities: Activity[];
}

// ── Activity List Response ──
export type ActivityListResponse = PaginatedResponse<Activity>;

// ── Activity type display config ──
export const ACTIVITY_TYPE_CONFIG: Record<ActivityType, { label: string; icon: string; color: string }> = {
  CALL: {
    label: 'تماس تلفنی',
    icon: 'Phone',
    color: '#3b82f6',
  },
  SMS: {
    label: 'پیامک',
    icon: 'MessageSquare',
    color: '#ec4899',
  },
  EMAIL: {
    label: 'ایمیل',
    icon: 'Mail',
    color: '#8b5cf6',
  },
  VISIT: {
    label: 'بازدید ملک',
    icon: 'MapPin',
    color: '#14b8a6',
  },
  MEETING: {
    label: 'جلسه',
    icon: 'Users',
    color: '#10b981',
  },
  NOTE: {
    label: 'یادداشت',
    icon: 'FileText',
    color: '#f59e0b',
  },
  FOLLOWUP: {
    label: 'پیگیری',
    icon: 'PhoneOutgoing',
    color: '#f97316',
  },
  TASK_COMPLETED: {
    label: 'تکمیل وظیفه',
    icon: 'CheckCircle2',
    color: '#06b6d4',
  },
  DEAL_UPDATED: {
    label: 'بروزرسانی معامله',
    icon: 'RefreshCw',
    color: '#6366f1',
  },
  LEAD_UPDATED: {
    label: 'بروزرسانی لید',
    icon: 'RefreshCw',
    color: '#a855f7',
  },
  OTHER: {
    label: 'سایر',
    icon: 'MoreHorizontal',
    color: '#6b7280',
  },
};

export const ALL_ACTIVITY_TYPES: ActivityType[] = [
  'CALL',
  'SMS',
  'EMAIL',
  'VISIT',
  'MEETING',
  'NOTE',
  'FOLLOWUP',
  'TASK_COMPLETED',
  'DEAL_UPDATED',
  'LEAD_UPDATED',
  'OTHER',
];

// ── Target type display config ──
export const ACTIVITY_TARGET_CONFIG: Record<ActivityTargetType, { label: string; icon: string }> = {
  lead: { label: 'لید', icon: 'UserPlus' },
  deal: { label: 'معامله', icon: 'Handshake' },
  customer: { label: 'مشتری', icon: 'User' },
  property: { label: 'ملک', icon: 'Building2' },
};
