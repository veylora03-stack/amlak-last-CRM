import { db } from '@/lib/db';
import {
  requirePermission,
  requireAuth,
  jsonResponse,
  errorResponse,
  getPaginationParams,
  getSearchParams,
  paginatedResponse,
  serializeBigInt,
} from '@/lib/api-helpers';
import { createAuditLog } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
const log = createLogger('AuditLogs');

export async function GET(request: NextRequest) {
  try {
    // ── AUTH + RBAC — Only ADMIN/MANAGER can view audit logs ──
    const authResult = await requirePermission(request, 'AUDIT_LOG_READ');
    if (authResult instanceof NextResponse) return authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const where: Record<string, unknown> = {};

    const entityType = params.get('entityType');
    if (entityType) where.entityType = entityType;

    const entityId = params.get('entityId');
    if (entityId) where.entityId = entityId;

    const userId = params.get('userId');
    if (userId) where.userId = userId;

    const action = params.get('action');
    if (action) where.action = { contains: action };

    const dateFrom = params.get('dateFrom');
    const dateTo = params.get('dateTo');
    if (dateFrom || dateTo) {
      const dateFilter: Record<string, unknown> = {};
      if (dateFrom) dateFilter.gte = new Date(dateFrom);
      if (dateTo) dateFilter.lte = new Date(dateTo);
      where.createdAt = dateFilter;
    }

    const [logs, total] = await Promise.all([
      db.auditLog.findMany({
        where,
        skip,
        take,
        include: { user: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      db.auditLog.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(logs), total, page, pageSize));
  } catch (error) {
    log.error('Audit logs GET error:', error);
    return errorResponse('خطا در دریافت لاگ فعالیت‌ها', 500);
  }
}

/**
 * POST — Record an audit log entry.
 * Used by the client error boundary (ERROR_BOUNDARY) and any client-side
 * code that needs to log an event without a dedicated API action.
 * Fire-and-forget semantics: the boundary must never break the UI, so an
 * unauthenticated request is acknowledged but not persisted.
 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) {
      return jsonResponse({ ok: true, skipped: true }, 200);
    }

    const body = await request.json().catch(() => null);
    if (!body) return errorResponse('بدنه درخواست نامعتبر است', 400);

    const { action, entityType, entityId, oldValue, newValue } = body;
    if (!action || !entityType) {
      return errorResponse('فیلدهای action و entityType الزامی هستند', 400);
    }

    await createAuditLog({
      userId: authResult.userId,
      action,
      entityType,
      entityId: entityId || null,
      oldValue: oldValue || null,
      newValue: newValue || null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ ok: true }, 201);
  } catch (error) {
    log.error('Audit logs POST error:', error);
    return errorResponse('خطا در ثبت لاگ فعالیت‌ها', 500);
  }
}
