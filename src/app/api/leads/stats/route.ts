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

const log = createLogger('LeadStats');

// ── GET /api/leads/stats — Get aggregate lead statistics ──
// Requires LEAD_READ permission (scoped by role)
// Supports optional date range: ?from=YYYY-MM-DD&to=YYYY-MM-DD
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'LEAD_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    // Parse date range from query params
    const { searchParams } = new URL(request.url);
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');

    // Build base filter
    const where: Record<string, unknown> = {
      deletedAt: null,
      isActive: true,
    };

    // Consultant scope — only own leads
    if (role === 'CONSULTANT') {
      where.assignedUserId = userId;
    }

    // Date range filter
    if (fromParam || toParam) {
      const createdAt: Record<string, Date> = {};
      if (fromParam) createdAt.gte = new Date(fromParam);
      if (toParam) createdAt.lte = new Date(toParam);
      where.createdAt = createdAt;
    }

    // ── Phase 1: Core counts — parallelized ──
    const [
      totalLeads,
      newLeads,
      contactedLeads,
      qualifiedLeads,
      visitScheduledLeads,
      negotiationLeads,
      wonLeads,
      lostLeads,
      archivedLeads,
    ] = await Promise.all([
      db.lead.count({ where }),
      db.lead.count({ where: { ...where, status: 'NEW' } }),
      db.lead.count({ where: { ...where, status: 'CONTACTED' } }),
      db.lead.count({ where: { ...where, status: 'QUALIFIED' } }),
      db.lead.count({ where: { ...where, status: 'VISIT_SCHEDULED' } }),
      db.lead.count({ where: { ...where, status: 'NEGOTIATION' } }),
      db.lead.count({ where: { ...where, status: 'WON' } }),
      db.lead.count({ where: { ...where, status: 'LOST' } }),
      db.lead.count({ where: { ...where, status: 'ARCHIVED' } }),
    ]);

    // ── Phase 2: Lead source breakdown — parallelized ──
    const [leadsBySource, leadsByStatusArr] = await Promise.all([
      db.lead.groupBy({
        by: ['source'],
        where,
        _count: { source: true },
      }),
      db.lead.groupBy({
        by: ['status'],
        where,
        _count: { status: true },
      }),
    ]);

    // ── Phase 3: Estimated value aggregation ──
    const valueAgg = await db.lead.aggregate({
      where,
      _sum: { estimatedValue: true },
      _avg: { estimatedValue: true },
    });

    // ── Build breakdowns ──
    const leadsBySourceBreakdown: Record<string, number> = {};
    for (const item of leadsBySource) {
      leadsBySourceBreakdown[item.source] = item._count.source;
    }

    const leadsByStatusBreakdown: Record<string, number> = {};
    for (const item of leadsByStatusArr) {
      leadsByStatusBreakdown[item.status] = item._count.status;
    }

    // ── Conversion rate: leads that reached WON / total leads ──
    const conversionRate = totalLeads > 0
      ? Math.round((wonLeads / totalLeads) * 100)
      : 0;

    return jsonResponse(serializeBigInt({
      totalLeads,
      newLeads,
      contactedLeads,
      qualifiedLeads,
      visitScheduledLeads,
      negotiationLeads,
      wonLeads,
      lostLeads,
      archivedLeads,
      conversionRate,
      totalEstimatedValue: valueAgg._sum.estimatedValue ?? BigInt(0),
      avgEstimatedValue: valueAgg._avg.estimatedValue ?? 0,
      leadsBySource: leadsBySourceBreakdown,
      leadsByStatus: leadsByStatusBreakdown,
    }));
  } catch (error) {
    log.error('Lead stats GET error:', error);
    return errorResponse(ERRORS.LEAD_GET_ERROR, 500);
  }
}
