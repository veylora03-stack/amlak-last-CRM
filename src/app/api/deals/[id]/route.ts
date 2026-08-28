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
import { decryptRelatedEntities } from '@/lib/field-encryption';
import { isValidDealTransition } from '@/lib/lead-scoring';

const log = createLogger('Deal');

// ── GET /api/deals/[id] — Get single deal ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const deal = await db.deal.findUnique({
      where: { id },
      include: {
        lead: { select: { id: true, code: true, fullName: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        stageHistory: {
          orderBy: { changedAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!deal || deal.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('معامله'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && deal.assignedUserId !== userId) {
      return errorResponse('شما فقط معاملات خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(decryptRelatedEntities(deal));
  } catch (error) {
    log.error('Deal GET error:', error);
    return errorResponse(ERRORS.DEAL_GET_ERROR, 500);
  }
}

// ── PUT /api/deals/[id] — Update a deal ──
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check deal exists
    const existing = await db.deal.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('معامله'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط معاملات خود را می‌توانید ویرایش کنید', 403);
    }

    // DATA INTEGRITY FIX: Validate stage transitions — cannot bypass the dedicated stage endpoint
    if (body.stage && body.stage !== existing.stage) {
      if (!isValidDealTransition(existing.stage, body.stage)) {
        return errorResponse(`تغییر مرحله از ${existing.stage} به ${body.stage} مجاز نیست`, 400);
      }
    }

    // ── Validation ──
    const enumErr = validateEnum('مرحله معامله', body.stage, 'dealStage');
    if (enumErr) return enumErr;

    const strErr =
      validateStringLength('عنوان', body.title, 200) ||
      validateStringLength('توضیحات', body.description, 2000);
    if (strErr) return strErr;

    const rangeErr = validateRange('احتمال', body.probability, 0, 100);
    if (rangeErr) return rangeErr;

    // Build update data
    const updateData: Record<string, unknown> = {};

    const allowedFields = [
      'title', 'stage', 'probability', 'description',
      'leadId', 'customerId', 'propertyId', 'assignedUserId',
      'expectedCloseDate', 'isActive',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // BigInt value
    if (body.value !== undefined) {
      updateData.value = body.value ? BigInt(body.value) : BigInt(0);
    }

    // Handle date field
    if (body.expectedCloseDate) {
      updateData.expectedCloseDate = new Date(body.expectedCloseDate);
    }

    const deal = await db.deal.update({
      where: { id },
      data: updateData,
    });

    // Fetch complete updated deal
    const completeDeal = await db.deal.findUnique({
      where: { id },
      include: {
        lead: { select: { id: true, code: true, fullName: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        stageHistory: {
          orderBy: { changedAt: 'desc' },
          take: 20,
        },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_DEAL,
      entityType: 'Deal',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(decryptRelatedEntities(completeDeal));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Deal PUT error:', error);
    return errorResponse(ERRORS.DEAL_UPDATE_ERROR, 500);
  }
}

// ── DELETE /api/deals/[id] — Soft delete a deal ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const existing = await db.deal.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('معامله'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط معاملات خود را می‌توانید حذف کنید', 403);
    }

    // Soft delete
    await db.deal.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_DEAL,
      entityType: 'Deal',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'معامله با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Deal DELETE error:', error);
    return errorResponse(ERRORS.DEAL_DELETE_ERROR, 500);
  }
}
