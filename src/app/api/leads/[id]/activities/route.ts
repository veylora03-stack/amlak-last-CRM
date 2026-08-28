import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  getSearchParams,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('LeadActivities');

// ── GET /api/leads/[id]/activities — Get activities for this lead ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // Check lead exists
    const lead = await db.lead.findUnique({ where: { id }, select: { id: true, assignedUserId: true, deletedAt: true } });
    if (!lead || lead.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && lead.assignedUserId !== userId) {
      return errorResponse('شما فقط سرنخ‌های خود را می‌توانید مشاهده کنید', 403);
    }

    const { page, pageSize, skip, take } = getPaginationParams(request);

    const [activities, total] = await Promise.all([
      db.activity.findMany({
        where: { leadId: id },
        skip,
        take,
        include: {
          user: { select: { id: true, name: true } },
        },
        orderBy: getOrderBy(request, { startDate: 'desc' }),
      }),
      db.activity.count({ where: { leadId: id } }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(activities), total, page, pageSize));
  } catch (error) {
    log.error('Lead activities GET error:', error);
    return errorResponse(ERRORS.ACTIVITY_GET_ERROR, 500);
  }
}
