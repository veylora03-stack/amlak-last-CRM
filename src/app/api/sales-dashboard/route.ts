import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  serializeBigInt,
  getIranToday,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('SalesDashboard');

// ── GET /api/sales-dashboard — Comprehensive sales dashboard analytics ──
// Requires DEAL_REPORT permission (ADMIN/MANAGER only for full access)
// CONSULTANT sees only own data, VIEWER sees aggregated stats only
// Supports optional date range: ?from=YYYY-MM-DD&to=YYYY-MM-DD&period=today|week|month|quarter|year
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'DEAL_REPORT');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    // ── Parse date range ──
    const { searchParams } = new URL(request.url);
    const periodParam = searchParams.get('period') || 'month';
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');

    const { today } = getIranToday();

    // Calculate date range based on period
    let rangeFrom: Date;
    let rangeTo: Date = new Date(today);
    rangeTo.setHours(23, 59, 59, 999);

    if (fromParam && toParam) {
      rangeFrom = new Date(fromParam);
      rangeTo = new Date(toParam);
      rangeTo.setHours(23, 59, 59, 999);
    } else {
      rangeFrom = new Date(today);
      switch (periodParam) {
        case 'today':
          rangeFrom.setHours(0, 0, 0, 0);
          break;
        case 'week': {
          const dayOfWeek = rangeFrom.getDay();
          rangeFrom.setDate(rangeFrom.getDate() - dayOfWeek);
          rangeFrom.setHours(0, 0, 0, 0);
          break;
        }
        case 'month':
          rangeFrom.setDate(1);
          rangeFrom.setHours(0, 0, 0, 0);
          break;
        case 'quarter': {
          const quarter = Math.floor(rangeFrom.getMonth() / 3);
          rangeFrom.setMonth(quarter * 3, 1);
          rangeFrom.setHours(0, 0, 0, 0);
          break;
        }
        case 'year':
          rangeFrom.setMonth(0, 1);
          rangeFrom.setHours(0, 0, 0, 0);
          break;
        default:
          rangeFrom.setDate(1);
          rangeFrom.setHours(0, 0, 0, 0);
      }
    }

    // Previous period for comparison
    const periodDuration = rangeTo.getTime() - rangeFrom.getTime();
    const prevRangeFrom = new Date(rangeFrom.getTime() - periodDuration);
    const prevRangeTo = new Date(rangeFrom.getTime() - 1);

    // ── Build scope-aware filters ──
    const dealScopeFilter = role === 'CONSULTANT' ? { assignedUserId: userId } : {};
    const leadScopeFilter = role === 'CONSULTANT' ? { assignedUserId: userId } : {};

    // ── PHASE 1: Current period KPIs (DB-level aggregation, no findMany) ──
    const currentDealWhere = {
      deletedAt: null,
      isActive: true,
      createdAt: { gte: rangeFrom, lte: rangeTo },
      ...dealScopeFilter,
    };

    const currentLeadWhere = {
      deletedAt: null,
      isActive: true,
      createdAt: { gte: rangeFrom, lte: rangeTo },
      ...leadScopeFilter,
    };

    const [
      // Current period deals — DB aggregation instead of findMany
      currentPipelineAgg,
      currentWonValueAgg,
      currentWonDeals,
      currentLostDeals,
      currentActiveCount,
      currentActiveValueAgg,
      // Current period leads
      currentNewLeads,
      currentQualifiedLeads,
      currentWonLeads,
    ] = await Promise.all([
      // Total pipeline value (all deals in period)
      db.deal.aggregate({ where: currentDealWhere, _sum: { value: true }, _count: true }),
      // Won value (only WON deals)
      db.deal.aggregate({ where: { ...currentDealWhere, stage: 'WON' }, _sum: { value: true } }),
      // Won deal count
      db.deal.count({ where: { ...currentDealWhere, stage: 'WON' } }),
      // Lost deal count
      db.deal.count({ where: { ...currentDealWhere, stage: 'LOST' } }),
      // Active deal count (not WON or LOST)
      db.deal.count({ where: { ...currentDealWhere, stage: { notIn: ['WON', 'LOST'] } } }),
      // Active deal value sum (for avg calculation)
      db.deal.aggregate({ where: { ...currentDealWhere, stage: { notIn: ['WON', 'LOST'] } }, _sum: { value: true } }),
      db.lead.count({ where: currentLeadWhere }),
      db.lead.count({
        where: { ...currentLeadWhere, status: { in: ['QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION', 'WON'] } },
      }),
      db.lead.count({
        where: { ...currentLeadWhere, status: 'WON' },
      }),
    ]);

    // ── Current period computed values (from DB aggregation) ──
    const currentPipelineValue = currentPipelineAgg._sum.value ?? BigInt(0);
    const currentWonValue = currentWonValueAgg._sum.value ?? BigInt(0);
    const currentClosedDeals = currentWonDeals + currentLostDeals;
    const currentWinRate = currentClosedDeals > 0
      ? Math.round((currentWonDeals / currentClosedDeals) * 100)
      : 0;
    const currentAvgDealValue = currentActiveCount > 0
      ? (currentActiveValueAgg._sum.value ?? BigInt(0)) / BigInt(currentActiveCount)
      : BigInt(0);

    // ── PHASE 2: Previous period KPIs (DB-level aggregation, no findMany) ──
    const prevDealWhere = {
      deletedAt: null,
      isActive: true,
      createdAt: { gte: prevRangeFrom, lte: prevRangeTo },
      ...dealScopeFilter,
    };

    const prevLeadWhere = {
      deletedAt: null,
      isActive: true,
      createdAt: { gte: prevRangeFrom, lte: prevRangeTo },
      ...leadScopeFilter,
    };

    const [
      prevPipelineAgg,
      prevWonDeals,
      prevLostDeals,
      prevNewLeads,
    ] = await Promise.all([
      db.deal.aggregate({ where: prevDealWhere, _sum: { value: true } }),
      db.deal.count({ where: { ...prevDealWhere, stage: 'WON' } }),
      db.deal.count({ where: { ...prevDealWhere, stage: 'LOST' } }),
      db.lead.count({ where: prevLeadWhere }),
    ]);

    const prevPipelineValue = prevPipelineAgg._sum.value ?? BigInt(0);
    const prevClosedDeals = prevWonDeals + prevLostDeals;
    const prevWinRate = prevClosedDeals > 0
      ? Math.round((prevWonDeals / prevClosedDeals) * 100)
      : 0;

    // ── Compute percentage changes ──
    function pctChange(current: number, previous: number): number {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    }

    function pctChangeBigInt(current: bigint, previous: bigint): number {
      if (previous === BigInt(0)) return current > BigInt(0) ? 100 : 0;
      const ratio = Number(current - previous) / Number(previous);
      return Math.round(ratio * 100);
    }

    // ── PHASE 3: Sales Funnel (all-time, not date-filtered) ──
    const funnelWhere = {
      deletedAt: null,
      isActive: true,
      ...leadScopeFilter,
    };

    const [
      funnelNew,
      funnelContacted,
      funnelQualified,
      funnelVisitScheduled,
      funnelNegotiation,
      funnelWon,
      funnelLost,
    ] = await Promise.all([
      db.lead.count({ where: { ...funnelWhere, status: 'NEW' } }),
      db.lead.count({ where: { ...funnelWhere, status: 'CONTACTED' } }),
      db.lead.count({ where: { ...funnelWhere, status: 'QUALIFIED' } }),
      db.lead.count({ where: { ...funnelWhere, status: 'VISIT_SCHEDULED' } }),
      db.lead.count({ where: { ...funnelWhere, status: 'NEGOTIATION' } }),
      db.lead.count({ where: { ...funnelWhere, status: 'WON' } }),
      db.lead.count({ where: { ...funnelWhere, status: 'LOST' } }),
    ]);

    // ── PHASE 4: Stage Distribution (pipeline value by stage) ──
    const allDealsWhere = {
      deletedAt: null,
      isActive: true,
      ...dealScopeFilter,
    };

    const stageDistribution = await db.deal.groupBy({
      by: ['stage'],
      where: allDealsWhere,
      _count: { stage: true },
      _sum: { value: true },
    });

    const stageDistMap: Record<string, { count: number; value: string }> = {};
    for (const item of stageDistribution) {
      stageDistMap[item.stage] = {
        count: item._count.stage,
        value: String(item._sum.value ?? BigInt(0)),
      };
    }

    // ── PHASE 5: Lead Source Breakdown ──
    const leadSourceBreakdown = await db.lead.groupBy({
      by: ['source'],
      where: { deletedAt: null, isActive: true, ...leadScopeFilter },
      _count: { source: true },
    });

    const leadSourceMap: Record<string, number> = {};
    for (const item of leadSourceBreakdown) {
      leadSourceMap[item.source] = item._count.source;
    }

    // ── PHASE 6: Consultant Performance (ADMIN/MANAGER only) ──
    // Optimized: replaced N+1 queries (1 per consultant) with a single groupBy query
    let consultantPerformance: Array<{
      userId: string;
      userName: string;
      leadCount: number;
      dealCount: number;
      wonDeals: number;
      totalDealValue: string;
      winRate: number;
    }> = [];

    if (role === 'ADMIN' || role === 'MANAGER') {
      // Get all consultants
      const consultants = await db.user.findMany({
        where: {
          role: { in: ['CONSULTANT', 'MANAGER'] },
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, name: true },
      });

      const consultantMap = new Map(consultants.map(c => [c.id, c.name]));

      // Single query: leads grouped by assignedUserId
      const [leadCountsByUser, dealCountsByUser, wonCountsByUser, dealValuesByUser] = await Promise.all([
        db.lead.groupBy({
          by: ['assignedUserId'],
          where: {
            assignedUserId: { in: consultants.map(c => c.id) },
            deletedAt: null,
            isActive: true,
            createdAt: { gte: rangeFrom, lte: rangeTo },
          },
          _count: { id: true },
        }),
        db.deal.groupBy({
          by: ['assignedUserId'],
          where: {
            assignedUserId: { in: consultants.map(c => c.id) },
            deletedAt: null,
            isActive: true,
            createdAt: { gte: rangeFrom, lte: rangeTo },
          },
          _count: { id: true },
        }),
        db.deal.groupBy({
          by: ['assignedUserId'],
          where: {
            assignedUserId: { in: consultants.map(c => c.id) },
            deletedAt: null,
            isActive: true,
            stage: 'WON',
            createdAt: { gte: rangeFrom, lte: rangeTo },
          },
          _count: { id: true },
        }),
        db.deal.groupBy({
          by: ['assignedUserId'],
          where: {
            assignedUserId: { in: consultants.map(c => c.id) },
            deletedAt: null,
            isActive: true,
            stage: 'WON',
            createdAt: { gte: rangeFrom, lte: rangeTo },
          },
          _sum: { value: true },
        }),
      ]);

      // Build lookup maps
      const leadCountMap = new Map(leadCountsByUser.map(r => [r.assignedUserId, r._count.id]));
      const dealCountMap = new Map(dealCountsByUser.map(r => [r.assignedUserId, r._count.id]));
      const wonCountMap = new Map(wonCountsByUser.map(r => [r.assignedUserId, r._count.id]));
      const dealValueMap = new Map(dealValuesByUser.map(r => [r.assignedUserId, r._sum.value ?? BigInt(0)]));

      // Build performance array
      consultantPerformance = consultants
        .map(c => {
          const leadCount = leadCountMap.get(c.id) ?? 0;
          const dealCount = dealCountMap.get(c.id) ?? 0;
          const wonDeals = wonCountMap.get(c.id) ?? 0;
          const totalDealValue = dealValueMap.get(c.id) ?? BigInt(0);
          const winRate = dealCount > 0 ? Math.round((wonDeals / dealCount) * 100) : 0;
          return {
            userId: c.id,
            userName: c.name,
            leadCount,
            dealCount,
            wonDeals,
            totalDealValue: String(totalDealValue),
            winRate,
          };
        })
        .filter(c => c.dealCount > 0 || c.leadCount > 0);
    }

    // ── Build Response ──
    return jsonResponse(serializeBigInt({
      // KPIs
      kpi: {
        newLeads: currentNewLeads,
        newLeadsChange: pctChange(currentNewLeads, prevNewLeads),
        activeDeals: currentActiveCount,
        pipelineValue: String(currentPipelineValue),
        pipelineValueChange: pctChangeBigInt(currentPipelineValue, prevPipelineValue),
        wonDeals: currentWonDeals,
        wonDealsChange: pctChange(currentWonDeals, prevWonDeals),
        wonValue: String(currentWonValue),
        winRate: currentWinRate,
        winRateChange: pctChange(currentWinRate, prevWinRate),
        avgDealValue: String(currentAvgDealValue),
        conversionRate: currentNewLeads > 0
          ? Math.round((currentWonLeads / currentNewLeads) * 100)
          : 0,
      },
      // Sales Funnel
      funnel: {
        new: funnelNew,
        contacted: funnelContacted,
        qualified: funnelQualified,
        visitScheduled: funnelVisitScheduled,
        negotiation: funnelNegotiation,
        won: funnelWon,
        lost: funnelLost,
      },
      // Stage Distribution
      stageDistribution: stageDistMap,
      // Lead Source Breakdown
      leadSources: leadSourceMap,
      // Consultant Performance
      consultantPerformance,
      // Period info
      period: {
        from: rangeFrom.toISOString(),
        to: rangeTo.toISOString(),
        type: periodParam,
      },
    }));
  } catch (error) {
    log.error('Sales Dashboard GET error:', error);
    return errorResponse(ERRORS.DASHBOARD_ERROR, 500);
  }
}
