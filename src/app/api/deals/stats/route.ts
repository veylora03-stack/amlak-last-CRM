import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('DealStats');

// ── GET /api/deals/stats — Get aggregate deal statistics ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'DEAL_REPORT');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const where: Record<string, unknown> = {
      deletedAt: null,
    };

    // Consultant scope — only own deals
    if (role === 'CONSULTANT') {
      where.assignedUserId = userId;
    }

    // ── DB-level aggregation (avoids loading all deals into JS memory) ──
    const [
      totalCount,
      totalValueAgg,
      wonCount,
      wonValueAgg,
      lostCount,
      activeCount,
      activeValueAgg,
      activeProbabilityAgg,
      stageGroups,
    ] = await Promise.all([
      // Total deal count
      db.deal.aggregate({ where, _count: true }),
      // Total value sum
      db.deal.aggregate({ where, _sum: { value: true } }),
      // Won deal count
      db.deal.aggregate({ where: { ...where, stage: 'WON' }, _count: true }),
      // Won value sum
      db.deal.aggregate({ where: { ...where, stage: 'WON' }, _sum: { value: true } }),
      // Lost deal count
      db.deal.aggregate({ where: { ...where, stage: 'LOST' }, _count: true }),
      // Active deal count (not WON or LOST)
      db.deal.aggregate({ where: { ...where, stage: { notIn: ['WON', 'LOST'] } }, _count: true }),
      // Active value sum
      db.deal.aggregate({ where: { ...where, stage: { notIn: ['WON', 'LOST'] } }, _sum: { value: true } }),
      // Active probability sum (for avg calculation)
      db.deal.aggregate({ where: { ...where, stage: { notIn: ['WON', 'LOST'] } }, _sum: { probability: true }, _count: true }),
      // Value and count by stage
      db.deal.groupBy({
        by: ['stage'],
        where,
        _sum: { value: true },
        _count: { stage: true },
      }),
    ]);

    // Calculate stats from DB aggregation results
    const totalDeals = totalCount._count;
    const totalValue = totalValueAgg._sum.value ?? BigInt(0);
    const wonDealCount = wonCount._count;
    const wonValue = wonValueAgg._sum.value ?? BigInt(0);
    const lostDealCount = lostCount._count;
    const activeDealCount = activeCount._count;
    const activeValue = activeValueAgg._sum.value ?? BigInt(0);

    // Win rate
    const closedDeals = wonDealCount + lostDealCount;
    const winRate = closedDeals > 0 ? Math.round((wonDealCount / closedDeals) * 100) : 0;

    // Average deal value (active)
    const avgDealValue = activeDealCount > 0 ? activeValue / BigInt(activeDealCount) : BigInt(0);

    // Average probability (active)
    const activeProbSum = activeProbabilityAgg._sum.probability ?? 0;
    const activeProbCount = activeProbabilityAgg._count;
    const avgProbability = activeProbCount > 0
      ? Math.round(activeProbSum / activeProbCount)
      : 0;

    // Value by stage + count by stage from groupBy
    const valueByStage: Record<string, bigint> = {};
    const countByStage: Record<string, number> = {};
    for (const group of stageGroups) {
      const stage = group.stage as string;
      valueByStage[stage] = group._sum.value ?? BigInt(0);
      countByStage[stage] = group._count.stage;
    }

    return jsonResponse(serializeBigInt({
      totalDeals,
      totalValue,
      wonDeals: wonDealCount,
      lostDeals: lostDealCount,
      activeDeals: activeDealCount,
      wonValue,
      winRate,
      avgDealValue,
      avgProbability,
      valueByStage,
      countByStage,
    }));
  } catch (error) {
    log.error('Deal stats GET error:', error);
    return errorResponse(ERRORS.DEAL_GET_ERROR, 500);
  }
}
