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

const log = createLogger('DealHistory');

// ── GET /api/deals/[id]/history — Get stage history for this deal ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // Check deal exists
    const deal = await db.deal.findUnique({ where: { id }, select: { id: true, assignedUserId: true, deletedAt: true } });
    if (!deal || deal.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('معامله'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && deal.assignedUserId !== userId) {
      return errorResponse('شما فقط معاملات خود را می‌توانید مشاهده کنید', 403);
    }

    const { page, pageSize, skip, take } = getPaginationParams(request);

    const [history, total] = await Promise.all([
      db.dealStageHistory.findMany({
        where: { dealId: id },
        skip,
        take,
        orderBy: { changedAt: 'desc' },
      }),
      db.dealStageHistory.count({ where: { dealId: id } }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(history), total, page, pageSize));
  } catch (error) {
    log.error('Deal history GET error:', error);
    return errorResponse(ERRORS.DEAL_GET_ERROR, 500);
  }
}
