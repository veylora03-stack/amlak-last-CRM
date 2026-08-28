import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('LeadDeals');

// ── GET /api/leads/[id]/deals — Get deals for this lead ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_READ');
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

    const [deals, total] = await Promise.all([
      db.deal.findMany({
        where: { leadId: id, deletedAt: null },
        skip,
        take,
        include: {
          assignedUser: { select: { id: true, name: true } },
          customer: { select: { id: true, fullName: true, code: true } },
          property: { select: { id: true, code: true, title: true } },
        },
        orderBy: getOrderBy(request, { createdAt: 'desc' }),
      }),
      db.deal.count({ where: { leadId: id, deletedAt: null } }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(deals), total, page, pageSize));
  } catch (error) {
    log.error('Lead deals GET error:', error);
    return errorResponse(ERRORS.DEAL_GET_ERROR, 500);
  }
}
