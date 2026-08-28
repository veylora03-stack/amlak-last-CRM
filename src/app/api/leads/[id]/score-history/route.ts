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

const log = createLogger('LeadScoreHistory');

// ── GET /api/leads/[id]/score-history — Get score history for this lead ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_READ');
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

    const [history, total] = await Promise.all([
      db.leadScoreHistory.findMany({
        where: { leadId: id },
        skip,
        take,
        orderBy: { changedAt: 'desc' },
      }),
      db.leadScoreHistory.count({ where: { leadId: id } }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(history), total, page, pageSize));
  } catch (error) {
    log.error('Lead score history GET error:', error);
    return errorResponse(ERRORS.LEAD_GET_ERROR, 500);
  }
}
