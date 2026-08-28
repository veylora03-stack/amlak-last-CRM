// UI-specific types for Pipeline Kanban
// Uses the ACTUAL Prisma/Backend DealStage enum: QUALIFICATION, PROPOSAL, NEGOTIATION, CLOSING, WON, LOST
// No `any` types — strict typing throughout

import type {
  Deal,
  DealStage,
  DealStageHistory,
  UserSummary,
  LeadSummary,
  CustomerSummary,
  PropertySummary,
  DealStats,
  PaginatedResponse,
} from '@/types/crm-v11';

// ── Re-export core types for convenience ──
export type {
  Deal,
  DealStage,
  DealStageHistory,
  UserSummary,
  LeadSummary,
  CustomerSummary,
  PropertySummary,
  DealStats,
};

// ── Pipeline Stage (alias for DealStage — single source of truth in crm-v11.ts) ──
export type PipelineStage = DealStage;

export const PIPELINE_STAGES: PipelineStage[] = [
  'QUALIFICATION',
  'PROPOSAL',
  'NEGOTIATION',
  'CLOSING',
  'WON',
  'LOST',
];

// ── Stage transitions & config — re-exported from deal-ui.ts (single source of truth) ──
import { DEAL_STAGE_TRANSITIONS, DEAL_STAGE_CONFIG } from '@/features/deals/types/deal-ui';
export { DEAL_STAGE_TRANSITIONS as PIPELINE_STAGE_TRANSITIONS, DEAL_STAGE_CONFIG as PIPELINE_STAGE_CONFIG } from '@/features/deals/types/deal-ui';

/** Check if a stage transition is valid */
export function isValidPipelineTransition(from: PipelineStage, to: PipelineStage): boolean {
  const allowed = DEAL_STAGE_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

/** Stages that require confirmation dialog for transition */
export function isSensitiveTransition(from: PipelineStage, to: PipelineStage): boolean {
  // Moving to WON or LOST always requires confirmation
  if (to === 'WON' || to === 'LOST') return true;
  // Moving backwards (e.g. PROPOSAL → QUALIFICATION) requires confirmation
  const fromIndex = PIPELINE_STAGES.indexOf(from);
  const toIndex = PIPELINE_STAGES.indexOf(to);
  if (toIndex < fromIndex) return true;
  return false;
}

// ── Pipeline Column (extends crm-v11 PipelineColumn for UI) ──
export interface PipelineColumnData {
  stage: PipelineStage;
  label: string;
  deals: PipelineDeal[];
  totalCount: number;
  totalValue: number;
  config: { label: string; color: string; headerClass: string };
}

// ── Pipeline Deal (lightweight deal for card display) ──
export interface PipelineDeal {
  id: string;
  code: string;
  title: string;
  stage: PipelineStage;
  value: number;
  probability: number;
  leadId?: string;
  customerId?: string;
  propertyId?: string;
  assignedUserId?: string;
  expectedCloseDate?: string;
  notes?: string;
  lead?: LeadSummary;
  customer?: CustomerSummary;
  property?: PropertySummary;
  assignedUser?: UserSummary;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ── Full Pipeline Data ──
export interface PipelineData {
  columns: Record<PipelineStage, PipelineDeal[]>;
  totalDeals: number;
  totalValue: number;
}

// ── Move Deal Request ──
export interface MoveDealRequest {
  dealId: string;
  newStage: PipelineStage;
  note?: string;
  lossReason?: string;
}

// ── Move Deal Dialog State ──
export interface MoveDealDialogState {
  open: boolean;
  deal: PipelineDeal | null;
  fromStage: PipelineStage | null;
  toStage: PipelineStage | null;
  submitting: boolean;
  error: string | null;
}

// ── Pipeline State ──
export interface PipelineState {
  pipeline: PipelineData | null;
  stats: DealStats | null;
  loading: boolean;
  error: string | null;
}
