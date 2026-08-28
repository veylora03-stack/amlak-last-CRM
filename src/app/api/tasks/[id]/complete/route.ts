import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('TaskComplete');

// ── POST /api/tasks/[id]/complete — Mark task as complete ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'TASK_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const existing = await db.task.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(ERRORS.NOT_FOUND('وظیفه'), 404);
    }

    // Check if already done
    if (existing.status === 'DONE') {
      return errorResponse(ERRORS.TASK_ALREADY_DONE, 400);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId && existing.createdById !== userId) {
      return errorResponse('شما فقط وظایف خود را می‌توانید تکمیل کنید', 403);
    }

    // Update status to DONE
    const task = await db.task.update({
      where: { id },
      data: {
        status: 'DONE',
        completedAt: new Date(),
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.TASK_COMPLETE,
      entityType: 'Task',
      entityId: id,
      oldValue: JSON.stringify({ status: existing.status }),
      newValue: JSON.stringify({ status: 'DONE', completedAt: new Date().toISOString() }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(serializeBigInt(task));
  } catch (error) {
    log.error('Task complete POST error:', error);
    return errorResponse(ERRORS.TASK_UPDATE_ERROR, 500);
  }
}
