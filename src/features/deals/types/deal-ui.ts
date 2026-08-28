// UI-specific types for Deal Management
// DealStage is now aligned with Prisma enum (source of truth: crm-v11.ts)
// No `any` types — strict typing throughout

import type {
  Deal,
  DealStage,
  DealStageHistory,
  DealFormData,
  DealStats,
  UserSummary,
  LeadSummary,
  CustomerSummary,
  PropertySummary,
  PaginatedResponse,
} from '@/types/crm-v11';

// ── Re-export core types for convenience ──
export type {
  Deal,
  DealStage,
  DealStageHistory,
  DealFormData,
  DealStats,
  UserSummary,
  LeadSummary,
  CustomerSummary,
  PropertySummary,
};

// ── Deal List Parameters ──
export interface DealListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  stage?: DealStage | '';
  leadId?: string;
  customerId?: string;
  propertyId?: string;
  assignedUserId?: string;
  isDeleted?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ── Deal List State ──
export interface DealListState {
  deals: Deal[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
}

// ── Deal Detail State ──
export interface DealDetailState {
  deal: Deal | null;
  loading: boolean;
  error: string | null;
}

// ── Deal Form Mode ──
export type DealFormMode = 'create' | 'edit';

// ── Deal Form State ──
export interface DealFormState {
  mode: DealFormMode;
  dealId: string | null;
  open: boolean;
  submitting: boolean;
  error: string | null;
}

// ── Deal Filters State ──
export interface DealFiltersState {
  stage: DealStage | '';
  assignedUserId: string;
  search: string;
}

// ── Deal Detail Tab ──
export type DealDetailTab = 'overview' | 'stage-history' | 'customer' | 'property' | 'activities';

// ── Stage History Entry (normalized from API) ──
export interface DealHistoryEntry {
  id: string;
  dealId: string;
  oldStage: DealStage | null;
  newStage: DealStage;
  changedBy: string;
  changedByName?: string;
  note?: string;
  createdAt: string;
}

// ── Deal List Response ──
export type DealListResponse = PaginatedResponse<Deal>;

// ── Stage transitions (mirrors DEAL_STAGE_TRANSITIONS in lead-scoring.ts) ──
export const DEAL_STAGE_TRANSITIONS: Record<DealStage, DealStage[]> = {
  QUALIFICATION: ['PROPOSAL', 'LOST'],
  PROPOSAL: ['NEGOTIATION', 'QUALIFICATION', 'LOST'],
  NEGOTIATION: ['CLOSING', 'PROPOSAL', 'LOST'],
  CLOSING: ['WON', 'NEGOTIATION', 'LOST'],
  WON: [],
  LOST: [],
};

/** Check if a deal stage transition is valid */
export function isValidDealStageTransition(from: DealStage, to: DealStage): boolean {
  const allowed = DEAL_STAGE_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

// ── Deal stage display config (shared with Pipeline) ──
export const DEAL_STAGE_CONFIG: Record<DealStage, { label: string; color: string; headerClass: string }> = {
  QUALIFICATION: {
    label: 'صلاحیت‌سنجی',
    color: '#3b82f6',
    headerClass: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  },
  PROPOSAL: {
    label: 'پیشنهاد',
    color: '#8b5cf6',
    headerClass: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
  },
  NEGOTIATION: {
    label: 'مذاکره',
    color: '#f59e0b',
    headerClass: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  },
  CLOSING: {
    label: 'بستن قرارداد',
    color: '#06b6d4',
    headerClass: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  },
  WON: {
    label: 'موفق',
    color: '#10b981',
    headerClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  },
  LOST: {
    label: 'از دست رفته',
    color: '#ef4444',
    headerClass: 'bg-red-500/20 text-red-400 border-red-500/30',
  },
};

export const ALL_DEAL_STAGES: DealStage[] = [
  'QUALIFICATION',
  'PROPOSAL',
  'NEGOTIATION',
  'CLOSING',
  'WON',
  'LOST',
];
