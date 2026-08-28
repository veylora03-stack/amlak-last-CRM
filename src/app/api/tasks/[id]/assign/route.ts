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
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('TaskAssign');

// ── POST /api/tasks/[id]/assign — Assign task to a user (MANAGER/ADMIN only) ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Only MANAGER and ADMIN can reassign tasks
    const authResult = await requirePermission(request, 'TASK_ASSIGN');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    if (!body.assignedUserId) {
      return errorResponse('شناسه کاربر مورد نظر (assignedUserId) الزامی است', 400);
    }

    // Check task exists
    const existing = await db.task.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(ERRORS.NOT_FOUND('وظیفه'), 404);
    }

    // Check target user exists and is active
    const targetUser = await db.user.findUnique({
      where: { id: body.assignedUserId },
      select: { id: true, name: true, isActive: true },
    });
    if (!targetUser || !targetUser.isActive) {
      return errorResponse('کاربر مورد نظر یافت نشد یا غیرفعال است', 404);
    }

    const oldAssignee = existing.assignedUserId;

    // Update assigned user
    const task = await db.task.update({
      where: { id },
      data: { assignedUserId: body.assignedUserId },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.TASK_ASSIGN,
      entityType: 'Task',
      entityId: id,
      oldValue: JSON.stringify({ assignedUserId: oldAssignee }),
      newValue: JSON.stringify({ assignedUserId: body.assignedUserId }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Fetch complete task with relations
    const completeTask = await db.task.findUnique({
      where: { id },
      include: {
        assignedUser: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    return jsonResponse(serializeBigInt(completeTask));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Task assign POST error:', error);
    return errorResponse(ERRORS.TASK_UPDATE_ERROR, 500);
  }
}
