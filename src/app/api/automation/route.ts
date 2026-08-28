// ── Automation Rules API ──
// GET: List all automation rules with triggers and actions
// POST: Create a new automation rule

import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  parseRequestBody,
  validateEnum,
  validateStringLength,
  serializeBigInt,
  AUDIT_ACTIONS,
  createAuditLog,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';

const log = createLogger('Automation');

// ── GET /api/automation — List all automation rules ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'SETTINGS_READ');
    if (authResult instanceof NextResponse) return authResult;

    // P1 FIX: Use include with executionLogs instead of N+1 loop
    const rules = await db.automationRule.findMany({
      include: {
        triggers: true,
        actions: true,
        executionLogs: {
          orderBy: { executedAt: 'desc' },
          take: 10,
        },
        _count: {
          select: { executionLogs: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Map to response format: rename executionLogs → recentLogs, add executionCount, remove _count
    const cleaned = rules.map(({ _count, executionLogs, ...rest }) => ({
      ...rest,
      recentLogs: executionLogs,
      executionCount: _count.executionLogs,
    }));

    return jsonResponse(serializeBigInt(cleaned));
  } catch (error) {
    log.error('Automation GET error:', error);
    return errorResponse('خطا در دریافت قوانین خودکار', 500);
  }
}

// ── POST /api/automation — Create a new automation rule ──
export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const body = await parseRequestBody(request);

    // Validate required fields
    if (!body.name || typeof body.name !== 'string' || body.name.trim() === '') {
      return errorResponse('نام قانون الزامی است', 400);
    }

    const strErr = validateStringLength('نام قانون', body.name, 200) ||
      validateStringLength('توضیحات', body.description, 1000);
    if (strErr) return strErr;

    // Validate triggers
    if (!body.triggers || !Array.isArray(body.triggers) || body.triggers.length === 0) {
      return errorResponse('حداقل یک تریگر الزامی است', 400);
    }

    for (const trigger of body.triggers) {
      const triggerErr = validateEnum('نوع تریگر', trigger.type, 'automationTriggerType');
      if (triggerErr) return triggerErr;
      // C9 FIX: Validate condition size to prevent abuse
      if (trigger.condition) {
        const condStr = JSON.stringify(trigger.condition);
        if (condStr.length > 5000) {
          return errorResponse('شرط تریگر بیش از حد طولانی است', 400);
        }
      }
    }

    // Validate actions
    if (!body.actions || !Array.isArray(body.actions) || body.actions.length === 0) {
      return errorResponse('حداقل یک اکشن الزامی است', 400);
    }

    for (const action of body.actions) {
      const actionErr = validateEnum('نوع اکشن', action.type, 'automationActionType');
      if (actionErr) return actionErr;
      // C9 FIX: Validate params size to prevent abuse
      if (action.params) {
        const paramsStr = JSON.stringify(action.params);
        if (paramsStr.length > 5000) {
          return errorResponse('پارامتر اکشن بیش از حد طولانی است', 400);
        }
      }
    }

    // Create rule with triggers and actions
    const rule = await db.automationRule.create({
      data: {
        name: body.name.trim(),
        description: body.description || null,
        isActive: body.isActive !== false,
        triggers: {
          create: body.triggers.map((t: { type: string; condition?: any }) => ({
            type: t.type,
            condition: t.condition ? JSON.stringify(t.condition) : null,
          })),
        },
        actions: {
          create: body.actions.map((a: { type: string; params?: any }) => ({
            type: a.type,
            params: a.params ? JSON.stringify(a.params) : null,
          })),
        },
      },
      include: {
        triggers: true,
        actions: true,
      },
    });

    // C4 FIX: Audit log for automation creation
    await createAuditLog({
      userId,
      action: 'CREATE_AUTOMATION',
      entityType: 'AutomationRule',
      entityId: rule.id,
      newValue: JSON.stringify({ name: rule.name, isActive: rule.isActive }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(serializeBigInt(rule), 201);
  } catch (error) {
    log.error('Automation POST error:', error);
    return errorResponse('خطا در ایجاد قانون خودکار', 500);
  }
}
