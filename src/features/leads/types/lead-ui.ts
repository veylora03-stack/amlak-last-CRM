// ==================== Lead UI Types ====================
// UI-specific types for the Lead Management feature
// Extends the core types from crm-v11.ts with UI state and form types

import type {
  Lead,
  LeadStatus,
  LeadSource,
  LeadFormData,
  LeadTag,
  LeadScoreHistory,
  PaginatedResponse,
  UserSummary,
  RegionSummary,
  CustomerSummary,
  DealSummary,
} from '@/types/crm-v11';

// Re-export core types for convenience
export type {
  Lead,
  LeadStatus,
  LeadSource,
  LeadFormData,
  LeadTag,
  LeadScoreHistory,
  UserSummary,
  RegionSummary,
  CustomerSummary,
  DealSummary,
};

// ── Lead List Query Parameters ──

export interface LeadListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  searchBy?: 'all' | 'name' | 'phone' | 'code';
  status?: LeadStatus | '';
  source?: LeadSource | '';
  assignedUserId?: string;
  regionId?: string;
  minScore?: number | '';
  maxScore?: number | '';
  tag?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ── Lead List State ──

export interface LeadListState {
  leads: Lead[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
}

// ── Lead Detail State ──

export interface LeadDetailState {
  lead: Lead | null;
  loading: boolean;
  error: string | null;
}

// ── Lead Form Mode ──

export type LeadFormMode = 'create' | 'edit';

// ── Lead Form State ──

export interface LeadFormState {
  mode: LeadFormMode;
  leadId: string | null;
  open: boolean;
  submitting: boolean;
  error: string | null;
}

// ── Convert Lead Dialog State ──

export interface ConvertLeadDialogState {
  open: boolean;
  leadId: string | null;
  leadName: string;
  converting: boolean;
  error: string | null;
}

// ── Lead Filters State ──

export interface LeadFiltersState {
  status: LeadStatus | '';
  source: LeadSource | '';
  assignedUserId: string;
  regionId: string;
  minScore: number | '';
  maxScore: number | '';
  search: string;
  searchBy: 'all' | 'name' | 'phone' | 'code';
}

// ── Lead Detail Tab ──

export type LeadDetailTab = 'overview' | 'activities' | 'deals' | 'score-history' | 'tags';

// ── Lead Status Transition (for UI guidance) ──
// Aligned with backend LEAD_STATUS_TRANSITIONS in lead-scoring.ts
export const LEAD_STATUS_TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  NEW: ['CONTACTED', 'LOST', 'ARCHIVED'],
  CONTACTED: ['QUALIFIED', 'LOST', 'ARCHIVED'],
  QUALIFIED: ['VISIT_SCHEDULED', 'NEGOTIATION', 'LOST', 'ARCHIVED'],
  VISIT_SCHEDULED: ['NEGOTIATION', 'QUALIFIED', 'LOST', 'ARCHIVED'],
  NEGOTIATION: ['WON', 'LOST', 'ARCHIVED'],
  WON: ['ARCHIVED'],
  LOST: ['ARCHIVED'],
  ARCHIVED: [],
};

// ── Score Ranges (for UI display) ──

export const SCORE_RANGES = {
  HOT: { min: 80, max: 100, label: 'داغ', color: 'emerald' },
  WARM: { min: 60, max: 79, label: 'گرم', color: 'green' },
  COOL: { min: 30, max: 59, label: 'سرد', color: 'amber' },
  COLD: { min: 0, max: 29, label: 'خیلی سرد', color: 'red' },
} as const;

export function getScoreRangeLabel(score: number): string {
  if (score >= SCORE_RANGES.HOT.min) return SCORE_RANGES.HOT.label;
  if (score >= SCORE_RANGES.WARM.min) return SCORE_RANGES.WARM.label;
  if (score >= SCORE_RANGES.COOL.min) return SCORE_RANGES.COOL.label;
  return SCORE_RANGES.COLD.label;
}

// ── Lead list API response shape ──

export type LeadListResponse = PaginatedResponse<Lead>;
