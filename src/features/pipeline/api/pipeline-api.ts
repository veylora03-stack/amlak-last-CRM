// Pipeline API Layer
// All API calls for the Pipeline Kanban feature
// Uses apiGet/apiPost + handleApiResponse for type-safe, authenticated requests

import { apiGet, apiPost, handleApiResponse } from '@/lib/api-client';
import type { PipelineStage, PipelineDeal, PipelineData, DealStats } from '../types/pipeline-ui';

// ── Get Pipeline Data (deals grouped by stage) ──
// GET /api/deals/pipeline
// Returns: Record<PipelineStage, Deal[]>
export async function getPipeline(): Promise<PipelineData> {
  const response = await apiGet('/api/deals/pipeline');
  const raw = await handleApiResponse<Record<string, unknown[]>>(response);

  // Normalize the API response into PipelineData
  const columns: Record<PipelineStage, PipelineDeal[]> = {
    QUALIFICATION: [],
    PROPOSAL: [],
    NEGOTIATION: [],
    CLOSING: [],
    WON: [],
    LOST: [],
  };

  let totalDeals = 0;
  let totalValue = 0;

  for (const [stage, deals] of Object.entries(raw)) {
    if (stage in columns && Array.isArray(deals)) {
      const pipelineDeals = (deals as Record<string, unknown>[]).map(normalizeDeal);
      columns[stage as PipelineStage] = pipelineDeals;
      totalDeals += pipelineDeals.length;
      totalValue += pipelineDeals.reduce((sum, d) => sum + (d.value || 0), 0);
    }
  }

  return { columns, totalDeals, totalValue };
}

// ── Move Deal to a New Stage ──
// POST /api/deals/[id]/stage
// Body: { stage: PipelineStage, note?: string }
export async function moveDealStage(
  dealId: string,
  newStage: PipelineStage,
  note?: string
): Promise<PipelineDeal> {
  const response = await apiPost(`/api/deals/${dealId}/stage`, {
    stage: newStage,
    note: note || undefined,
  });
  const data = await handleApiResponse(response);
  return normalizeDeal(data);
}

// ── Get Deal Statistics ──
// GET /api/deals/stats
// Requires DEAL_REPORT permission
export async function getDealStats(): Promise<DealStats> {
  const response = await apiGet('/api/deals/stats');
  return handleApiResponse<DealStats>(response);
}

// ── Normalize API deal response to PipelineDeal ──
// Handles BigInt serialization (value comes as string from API)
function normalizeDeal(raw: Record<string, unknown>): PipelineDeal {
  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? ''),
    title: String(raw.title ?? ''),
    stage: (raw.stage as PipelineStage) ?? 'QUALIFICATION',
    value: typeof raw.value === 'string' ? Number(raw.value) : (raw.value as number) ?? 0,
    probability: (raw.probability as number) ?? 0,
    leadId: raw.leadId ? String(raw.leadId) : undefined,
    customerId: raw.customerId ? String(raw.customerId) : undefined,
    propertyId: raw.propertyId ? String(raw.propertyId) : undefined,
    assignedUserId: raw.assignedUserId ? String(raw.assignedUserId) : undefined,
    expectedCloseDate: raw.expectedCloseDate ? String(raw.expectedCloseDate) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
    lead: raw.lead as PipelineDeal['lead'],
    customer: raw.customer as PipelineDeal['customer'],
    property: raw.property as PipelineDeal['property'],
    assignedUser: raw.assignedUser as PipelineDeal['assignedUser'],
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
  };
}
