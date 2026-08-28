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
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { isValidDealTransition } from '@/lib/lead-scoring';
import { executeAutomation } from '@/lib/automation-engine';

const log = createLogger('DealStage');

// ── POST /api/deals/[id]/stage — Change deal stage ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_STAGE_CHANGE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    if (!body.stage) {
      return errorResponse('مرحله جدید الزامی است', 400);
    }

    // P9 FIX: Validate note length
    if (body.note) {
      const strErr = validateStringLength('یادداشت', body.note, 2000);
      if (strErr) return strErr;
    }

    // Validate enum
    const enumErr = validateEnum('مرحله معامله', body.stage, 'dealStage');
    if (enumErr) return enumErr;

    const existing = await db.deal.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('معامله'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط معاملات خود را می‌توانید تغییر دهید', 403);
    }

    // Validate transition
    if (!isValidDealTransition(existing.stage, body.stage)) {
      return errorResponse(ERRORS.DEAL_INVALID_STAGE, 400);
    }

    const oldStage = existing.stage;

    // Update within transaction + create history
    await db.$transaction(async (tx) => {
      await tx.deal.update({
        where: { id },
        data: { stage: body.stage },
      });

      await tx.dealStageHistory.create({
        data: {
          dealId: id,
          oldStage: oldStage,
          newStage: body.stage,
          note: body.note || null,
          changedBy: userId,
        },
      });
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DEAL_STAGE_CHANGE,
      entityType: 'Deal',
      entityId: id,
      oldValue: JSON.stringify({ stage: oldStage }),
      newValue: JSON.stringify({ stage: body.stage, note: body.note || null }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Trigger automation (non-blocking)
    executeAutomation('DEAL_STAGE_CHANGED', {
      dealId: id,
      oldStage,
      newStage: body.stage,
      userId,
    }).catch(() => {});

    const updated = await db.deal.findUnique({
      where: { id },
      include: {
        lead: { select: { id: true, code: true, fullName: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
        assignedUser: { select: { id: true, name: true } },
      },
    });

    return jsonResponse(serializeBigInt(updated));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Deal stage POST error:', error);
    return errorResponse(ERRORS.DEAL_UPDATE_ERROR, 500);
  }
}
