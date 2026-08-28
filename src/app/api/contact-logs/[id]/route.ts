import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('ContactLog');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'CONTACT_LOG_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const contactLog = await db.contactLog.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, fullName: true, phonePrimary: true } },
        user: { select: { id: true, name: true } },
        attachments: true,
      },
    });
    if (!contactLog) return errorResponse('تماس یافت نشد', 404);

    // ── H2 FIX: Consultant scope — can only view own contact logs ──
    if (role === 'CONSULTANT' && contactLog.userId !== userId) {
      return errorResponse('شما فقط تماس‌های خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(decryptRelatedEntities(contactLog));
  } catch (error) {
    log.error('ContactLog GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات تماس', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'CONTACT_LOG_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    const existing = await db.contactLog.findUnique({ where: { id } });
    if (!existing) return errorResponse('تماس یافت نشد', 404);

    // ── H2 FIX: Consultant scope — can only update own contact logs ──
    if (role === 'CONSULTANT' && existing.userId !== userId) {
      return errorResponse('شما فقط تماس‌های خود را می‌توانید ویرایش کنید', 403);
    }

    const updateData: Record<string, unknown> = {};
    const allowedFields = [
      'contactType', 'answered', 'contactedPerson', 'summary',
      'customerResponse', 'result', 'cooperationStatus', 'nextAction',
    ];
    for (const field of allowedFields) {
      if (body[field] !== undefined) updateData[field] = body[field];
    }

    if (body.date) updateData.date = new Date(body.date);
    if (body.nextFollowUpDate) updateData.nextFollowUpDate = new Date(body.nextFollowUpDate);

    const contactLog = await db.contactLog.update({
      where: { id },
      data: updateData,
      include: {
        customer: { select: { id: true, fullName: true, phonePrimary: true } },
        user: { select: { id: true, name: true } },
        attachments: true,
      },
    });

    // When nextFollowUpDate is updated, also update customer's nextFollowUpDate
    if (body.nextFollowUpDate && existing.customerId) {
      try {
        await db.customer.update({
          where: { id: existing.customerId },
          data: { nextFollowUpDate: new Date(body.nextFollowUpDate) },
        });
      } catch (customerUpdateError) {
        log.error('Customer nextFollowUpDate update error (non-blocking):', customerUpdateError);
      }
    }

    // Audit log using createAuditLog (has try/catch built-in)
    await createAuditLog({
      userId: userId,
      action: 'UPDATE_CONTACT_LOG',
      entityType: 'ContactLog',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(decryptRelatedEntities(contactLog));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('ContactLog PUT error:', error);
    return errorResponse(ERRORS.CONTACT_LOG_UPDATE_ERROR, 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'CONTACT_LOG_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const existing = await db.contactLog.findUnique({ where: { id } });
    if (!existing) return errorResponse('تماس یافت نشد', 404);

    // ── Consultant scope: can only delete own contact logs ──
    if (role === 'CONSULTANT' && existing.userId !== userId) {
      return errorResponse('شما فقط تماس‌های خود را می‌توانید حذف کنید', 403);
    }

    // ── H7 FIX: Soft-delete instead of hard-delete ──
    await db.contactLog.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });

    // Add audit log (was missing)
    await createAuditLog({
      userId: userId,
      action: 'DELETE_CONTACT_LOG',
      entityType: 'ContactLog',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'تماس با موفقیت حذف شد', id });
  } catch (error) {
    log.error('ContactLog DELETE error:', error);
    return errorResponse(ERRORS.CONTACT_LOG_DELETE_ERROR, 500);
  }
}
