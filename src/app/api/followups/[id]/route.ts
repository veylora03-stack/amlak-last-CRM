import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody, getIranToday } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Followup');

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requirePermission(request, 'FOLLOWUP_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const followup = await db.followUp.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, fullName: true, phonePrimary: true } },
        contract: { select: { id: true, code: true } },
        user: { select: { id: true, name: true } },
      },
    });
    if (!followup) return errorResponse('پیگیری پیدا نشد', 404);

    // ── H3 FIX: Consultant scope — can only view own followups ──
    if (role === 'CONSULTANT' && followup.userId !== userId) {
      return errorResponse('شما فقط پیگیری‌های خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(decryptRelatedEntities(followup));
  } catch (error) {
    log.error('Followup GET error:', error);
    return errorResponse(ERRORS.FOLLOWUP_GET_ERROR, 500);
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requirePermission(request, 'FOLLOWUP_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);
    const existing = await db.followUp.findUnique({ where: { id } });
    if (!existing) return errorResponse('پیگیری پیدا نشد', 404);

    // ── H3 FIX: Consultant scope — can only update own followups ──
    if (role === 'CONSULTANT' && existing.userId !== userId) {
      return errorResponse('شما فقط پیگیری‌های خود را می‌توانید ویرایش کنید', 403);
    }

    const updateData: Record<string, unknown> = {};

    // ── M3 FIX: Auto-set completedAt when completed=true and no completedAt provided ──
    if (body.completed === true) {
      updateData.completed = true;
      updateData.completedAt = body.completedAt ? new Date(body.completedAt) : new Date();
    } else if (body.completed === false) {
      updateData.completed = false;
      updateData.completedAt = null;
    }

    // Update other fields
    if (body.type) updateData.type = body.type;
    if (body.description) updateData.description = body.description;
    if (body.dueDate) updateData.dueDate = new Date(body.dueDate);
    if (body.contactedPerson) updateData.contactedPerson = body.contactedPerson;
    if (body.wasAnswered !== undefined) updateData.wasAnswered = body.wasAnswered;
    if (body.callResult) updateData.callResult = body.callResult;
    if (body.callSummary) updateData.callSummary = body.callSummary;

    const updated = await db.followUp.update({
      where: { id },
      data: updateData,
      include: {
        customer: { select: { fullName: true, phonePrimary: true } },
        contract: { select: { code: true } },
        user: { select: { name: true } },
      },
    });

    // When dueDate changes, update customer's nextFollowUpDate if followup belongs to a customer
    if (body.dueDate && existing.customerId) {
      try {
        const newDueDate = new Date(body.dueDate);
        // ── L8 FIX: Use Iran timezone instead of server-local time ──
        const { today } = getIranToday();
        if (newDueDate >= today) {
          await db.customer.update({
            where: { id: existing.customerId },
            data: { nextFollowUpDate: newDueDate },
          });
        }
      } catch (customerUpdateError) {
        log.error('Customer nextFollowUpDate update error (non-blocking):', customerUpdateError);
      }
    }

    // Create audit log using createAuditLog (with try/catch built-in)
    await createAuditLog({
      userId: userId,
      action: body.completed ? AUDIT_ACTIONS.COMPLETE_FOLLOWUP : 'UPDATE_FOLLOWUP',
      entityType: 'FollowUp',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt({ completed: existing.completed, callResult: existing.callResult })),
      newValue: JSON.stringify(serializeBigInt({ completed: body.completed ?? existing.completed, callResult: body.callResult ?? existing.callResult })),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(decryptRelatedEntities(updated));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Followup PUT error:', error);
    return errorResponse(ERRORS.FOLLOWUP_UPDATE_ERROR, 500);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requirePermission(request, 'FOLLOWUP_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const existing = await db.followUp.findUnique({ where: { id } });
    if (!existing) return errorResponse('پیگیری پیدا نشد', 404);

    // ── Consultant scope: can only delete own followups ──
    if (role === 'CONSULTANT' && existing.userId !== userId) {
      return errorResponse('شما فقط پیگیری‌های خود را می‌توانید حذف کنید', 403);
    }

    // ── H7 FIX: Soft-delete instead of hard-delete ──
    await db.followUp.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });

    // Create audit log using createAuditLog (already has try/catch built-in)
    await createAuditLog({
      userId: userId,
      action: 'DELETE_FOLLOWUP',
      entityType: 'FollowUp',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'پیگیری حذف شد' });
  } catch (error) {
    log.error('Followup DELETE error:', error);
    return errorResponse(ERRORS.FOLLOWUP_DELETE_ERROR, 500);
  }
}
