import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  getPaginationParams,
  paginatedResponse,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('ActivityTimeline');

// ── GET /api/activities/timeline — Get activities grouped by date ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { page, pageSize, skip, take } = getPaginationParams(request);

    const where: Record<string, unknown> = {};

    // DATA INTEGRITY FIX: Exclude soft-deleted activities
    where.deletedAt = null;

    // Consultant scope — only see own activities
    if (role === 'CONSULTANT') {
      where.userId = userId;
    }

    const [activities, total] = await Promise.all([
      db.activity.findMany({
        where,
        skip,
        take,
        include: {
          user: { select: { id: true, name: true } },
          lead: { select: { id: true, code: true, fullName: true } },
          deal: { select: { id: true, code: true, title: true } },
          customer: { select: { id: true, fullName: true, code: true } },
          property: { select: { id: true, code: true, title: true } },
        },
        orderBy: { startDate: 'desc' },
      }),
      db.activity.count({ where }),
    ]);

    // Group activities by date (YYYY-MM-DD)
    const grouped: Record<string, unknown[]> = {};
    for (const activity of activities) {
      const dateKey = new Date(activity.startDate).toISOString().split('T')[0];
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(serializeBigInt(activity));
    }

    return jsonResponse({
      timeline: grouped,
      total,
      page,
      pageSize,
    });
  } catch (error) {
    log.error('Activity timeline GET error:', error);
    return errorResponse(ERRORS.ACTIVITY_GET_ERROR, 500);
  }
}
