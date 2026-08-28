// ── Single Automation Rule API ──
// GET: Get a single automation rule
// PUT: Update an automation rule (toggle active, update name/description)
// DELETE: Delete an automation rule

import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  parseRequestBody,
  validateStringLength,
  validateEnum,
  serializeBigInt,
  AUDIT_ACTIONS,
  createAuditLog,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';

const log = createLogger('Automation');

// ── GET /api/automation/[id] ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'SETTINGS_READ');
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;
    const rule = await db.automationRule.findUnique({
      where: { id },
      include: {
        triggers: true,
        actions: true,
        executionLogs: {
          orderBy: { executedAt: 'desc' },
          take: 50,
        },
      },
    });

    if (!rule) {
      return errorResponse('قانون خودکار یافت نشد', 404);
    }

    return jsonResponse(serializeBigInt(rule));
  } catch (error) {
    log.error('Automation GET [id] error:', error);
    return errorResponse('خطا در دریافت قانون خودکار', 500);
  }
}

// ── PUT /api/automation/[id] ──
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check if rule exists
    const existing = await db.automationRule.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('قانون خودکار یافت نشد', 404);
    }

    // Validate string fields if provided
    if (body.name) {
      const strErr = validateStringLength('نام قانون', body.name, 200);
      if (strErr) return strErr;
    }
    if (body.description) {
      const strErr = validateStringLength('توضیحات', body.description, 1000);
      if (strErr) return strErr;
    }

    // C9 FIX: Validate triggers/actions if provided
    if (body.triggers && Array.isArray(body.triggers)) {
      for (const trigger of body.triggers) {
        const triggerErr = validateEnum('نوع تریگر', trigger.type, 'automationTriggerType');
        if (triggerErr) return triggerErr;
        // Validate condition size
        if (trigger.condition) {
          const condStr = JSON.stringify(trigger.condition);
          if (condStr.length > 5000) {
            return errorResponse('شرط تریگر بیش از حد طولانی است', 400);
          }
        }
      }
    }
    if (body.actions && Array.isArray(body.actions)) {
      for (const action of body.actions) {
        const actionErr = validateEnum('نوع اکشن', action.type, 'automationActionType');
        if (actionErr) return actionErr;
        // Validate params size
        if (action.params) {
          const paramsStr = JSON.stringify(action.params);
          if (paramsStr.length > 5000) {
            return errorResponse('پارامتر اکشن بیش از حد طولانی است', 400);
          }
        }
      }
    }

    // Update rule
    const updated = await db.automationRule.update({
      where: { id },
      data: {
        name: body.name?.trim() || undefined,
        description: body.description !== undefined ? body.description : undefined,
        isActive: body.isActive !== undefined ? body.isActive : undefined,
      },
      include: {
        triggers: true,
        actions: true,
      },
    });

    return jsonResponse(serializeBigInt(updated));
  } catch (error) {
    log.error('Automation PUT [id] error:', error);
    return errorResponse('خطا در بروزرسانی قانون خودکار', 500);
  }
}

// ── DELETE /api/automation/[id] ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;

    // Check if rule exists
    const existing = await db.automationRule.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('قانون خودکار یافت نشد', 404);
    }

    // C3 FIX: Soft delete — deactivate instead of hard delete
    await db.automationRule.update({ where: { id }, data: { isActive: false } });

    // C4 FIX: Audit log for automation deletion
    await createAuditLog({
      userId: authResult.userId,
      action: 'DELETE_AUTOMATION',
      entityType: 'AutomationRule',
      entityId: id,
      oldValue: JSON.stringify({ name: existing.name, isActive: true }),
      newValue: JSON.stringify({ isActive: false }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'قانون خودکار حذف شد' });
  } catch (error) {
    log.error('Automation DELETE [id] error:', error);
    return errorResponse('خطا در حذف قانون خودکار', 500);
  }
}
