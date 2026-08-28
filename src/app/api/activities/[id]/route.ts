import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
  validateEnum,
  validateStringLength,
  validateRange,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('Activity');

// ── GET /api/activities/[id] — Get single activity ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const activity = await db.activity.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true } },
        lead: { select: { id: true, code: true, fullName: true } },
        deal: { select: { id: true, code: true, title: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
      },
    });

    if (!activity) {
      return errorResponse(ERRORS.NOT_FOUND('فعالیت'), 404);
    }

    // Consultant scope — only see own activities
    if (role === 'CONSULTANT' && activity.userId !== userId) {
      return errorResponse('شما فقط فعالیت‌های خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(serializeBigInt(activity));
  } catch (error) {
    log.error('Activity GET error:', error);
    return errorResponse(ERRORS.ACTIVITY_GET_ERROR, 500);
  }
}

// ── PUT /api/activities/[id] — Update an activity ──
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check activity exists
    const existing = await db.activity.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(ERRORS.NOT_FOUND('فعالیت'), 404);
    }

    // Consultant scope — only update own activities
    if (role === 'CONSULTANT' && existing.userId !== userId) {
      return errorResponse('شما فقط فعالیت‌های خود را می‌توانید ویرایش کنید', 403);
    }

    // ── Validation ──
    const enumErr = validateEnum('نوع فعالیت', body.type, 'activityType');
    if (enumErr) return enumErr;

    const strErr =
      validateStringLength('موضوع', body.subject, 200) ||
      validateStringLength('توضیحات', body.description, 2000) ||
      validateStringLength('مکان', body.location, 200);
    if (strErr) return strErr;

    const rangeErr = validateRange('مدت', body.duration, 0, 99999);
    if (rangeErr) return rangeErr;

    // Build update data
    const updateData: Record<string, unknown> = {};

    const allowedFields = [
      'type', 'subject', 'description', 'duration',
      'location', 'isCompleted',
      'leadId', 'dealId', 'customerId', 'propertyId',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // Handle date fields
    if (body.startDate) {
      updateData.startDate = new Date(body.startDate);
    }
    if (body.endDate) {
      updateData.endDate = new Date(body.endDate);
    }

    // Handle completedAt
    if (body.isCompleted === true && !existing.isCompleted) {
      updateData.completedAt = new Date();
    } else if (body.isCompleted === false) {
      updateData.completedAt = null;
    }

    const activity = await db.activity.update({
      where: { id },
      data: updateData,
    });

    // Fetch complete updated activity
    const completeActivity = await db.activity.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true } },
        lead: { select: { id: true, code: true, fullName: true } },
        deal: { select: { id: true, code: true, title: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_ACTIVITY,
      entityType: 'Activity',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(serializeBigInt(completeActivity));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Activity PUT error:', error);
    return errorResponse(ERRORS.ACTIVITY_UPDATE_ERROR, 500);
  }
}

// ── DELETE /api/activities/[id] — Soft delete an activity (set isActive=false) ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const existing = await db.activity.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(ERRORS.NOT_FOUND('فعالیت'), 404);
    }

    // Consultant scope — only delete own activities
    if (role === 'CONSULTANT' && existing.userId !== userId) {
      return errorResponse('شما فقط فعالیت‌های خود را می‌توانید حذف کنید', 403);
    }

    // Soft delete via deletedAt
    await db.activity.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_ACTIVITY,
      entityType: 'Activity',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'فعالیت با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Activity DELETE error:', error);
    return errorResponse(ERRORS.ACTIVITY_DELETE_ERROR, 500);
  }
}
