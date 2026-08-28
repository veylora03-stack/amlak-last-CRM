import { db } from '@/lib/db';
import { requirePermission, getPaginationParams, paginatedResponse, jsonResponse, errorResponse } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
const log = createLogger('Property');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── AUTH ──
    const authResult = await requirePermission(request, 'PROPERTY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // ── Check that property exists and isn't deleted ──
    const property = await db.property.findUnique({
      where: { id },
      select: { id: true, deletedAt: true, consultantId: true },
    });

    if (!property || property.deletedAt) {
      return errorResponse('ملک یافت نشد', 404);
    }

    // ── Consultant scope: can only view status history of own properties ──
    if (role === 'CONSULTANT' && property.consultantId !== userId) {
      return errorResponse('شما فقط تاریخچه وضعیت املاک خود را می‌توانید مشاهده کنید', 403);
    }

    // ── Pagination ──
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const [history, total] = await Promise.all([
      db.propertyStatusHistory.findMany({
        where: { propertyId: id },
        include: {
          property: { select: { code: true, title: true } },
        },
        orderBy: { changedAt: 'desc' },
        skip,
        take,
      }),
      db.propertyStatusHistory.count({ where: { propertyId: id } }),
    ]);

    return jsonResponse(paginatedResponse(history, total, page, pageSize));
  } catch (error) {
    log.error('Status history error:', error);
    return errorResponse(ERRORS.STATUS_HISTORY_ERROR, 500);
  }
}
