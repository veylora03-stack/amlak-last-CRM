import { db } from '@/lib/db';
import {
  requirePermission,
  jsonResponse,
  errorResponse,
  getPaginationParams,
  getSearchParams,
  paginatedResponse,
  getBooleanFilter,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
const log = createLogger('Notifications');

export async function GET(request: NextRequest) {
  try {
    // ── AUTH + RBAC ──
    const authResult = await requirePermission(request, 'NOTIFICATION_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // ── Always filter by session userId (each user sees only their own) ──
    const where: Record<string, unknown> = { userId, deletedAt: null };

    // ── Read/unread filter using getBooleanFilter (fixes isRead=false) ──
    const isRead = getBooleanFilter(params, 'isRead');
    if (isRead !== undefined) {
      where.isRead = isRead;
    }

    // Type filter
    const type = params.get('type');
    if (type) {
      where.type = type;
    }

    const [notifications, total] = await Promise.all([
      db.notification.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      db.notification.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(notifications, total, page, pageSize));
  } catch (error) {
    log.error('Notifications GET error:', error);
    return errorResponse(ERRORS.NOTIFICATION_GET_ERROR, 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    // ── AUTH + RBAC ──
    const authResult = await requirePermission(request, 'NOTIFICATION_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    // ── M8 FIX: Use parseRequestBody for safe JSON parsing ──
    const body = await parseRequestBody(request);

    // Mark single notification as read (must belong to this user)
    if (body.id) {
      const notification = await db.notification.findUnique({
        where: { id: body.id },
      });

      // Ensure the notification belongs to the authenticated user
      if (!notification || notification.userId !== userId) {
        return errorResponse('اعلان یافت نشد یا دسترسی ندارید', 404);
      }

      const updated = await db.notification.update({
        where: { id: body.id },
        data: { isRead: true },
      });

      return jsonResponse(updated);
    }

    // Mark all notifications as read for the current user
    if (body.markAll) {
      await db.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });

      return jsonResponse({ message: 'تمام اعلان‌ها به عنوان خوانده شده علامت‌گذاری شدند' });
    }

    // Mark multiple notifications as read (must all belong to this user)
    if (body.ids && Array.isArray(body.ids)) {
      // Verify all IDs belong to the current user
      const ownedCount = await db.notification.count({
        where: { id: { in: body.ids }, userId },
      });

      if (ownedCount !== body.ids.length) {
        return errorResponse('برخی اعلان‌ها متعلق به شما نیست', 403);
      }

      await db.notification.updateMany({
        where: { id: { in: body.ids }, userId },
        data: { isRead: true },
      });

      return jsonResponse({ message: `${body.ids.length} اعلان خوانده شد` });
    }

    return errorResponse('شناسه اعلان یا عملیات مشخص نشده', 400);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Notifications PUT error:', error);
    return errorResponse('خطا در به‌روزرسانی اعلان‌ها', 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // ── AUTH + RBAC ──
    const authResult = await requirePermission(request, 'NOTIFICATION_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const params = getSearchParams(request);
    const id = params.get('id');

    if (!id) {
      return errorResponse('شناسه اعلان مشخص نشده', 400);
    }

    // Verify the notification belongs to the authenticated user
    const notification = await db.notification.findUnique({
      where: { id },
    });

    if (!notification || notification.userId !== userId) {
      return errorResponse('اعلان یافت نشد یا دسترسی ندارید', 404);
    }

    // C3 FIX: Soft delete using deletedAt
    await db.notification.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return jsonResponse({ message: 'اعلان با موفقیت حذف شد' });
  } catch (error) {
    log.error('Notifications DELETE error:', error);
    return errorResponse(ERRORS.NOTIFICATION_DELETE_ERROR, 500);
  }
}
