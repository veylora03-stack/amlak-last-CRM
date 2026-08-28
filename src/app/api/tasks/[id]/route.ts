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

const log = createLogger('Task');

// ── GET /api/tasks/[id] — Get single task ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'TASK_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const task = await db.task.findUnique({
      where: { id },
      include: {
        assignedUser: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        lead: { select: { id: true, code: true, fullName: true } },
        deal: { select: { id: true, code: true, title: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
      },
    });

    if (!task) {
      return errorResponse(ERRORS.NOT_FOUND('وظیفه'), 404);
    }

    // Consultant scope — only see own tasks
    if (role === 'CONSULTANT' && task.assignedUserId !== userId && task.createdById !== userId) {
      return errorResponse('شما فقط وظایف خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(serializeBigInt(task));
  } catch (error) {
    log.error('Task GET error:', error);
    return errorResponse(ERRORS.TASK_GET_ERROR, 500);
  }
}

// ── PUT /api/tasks/[id] — Update a task ──
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'TASK_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check task exists
    const existing = await db.task.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(ERRORS.NOT_FOUND('وظیفه'), 404);
    }

    // Consultant scope — only update own tasks
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId && existing.createdById !== userId) {
      return errorResponse('شما فقط وظایف خود را می‌توانید ویرایش کنید', 403);
    }

    // ── Validation ──
    const enumErr =
      validateEnum('وضعیت وظیفه', body.status, 'taskStatus') ||
      validateEnum('اولویت', body.priority, 'taskPriority');
    if (enumErr) return enumErr;

    const strErr =
      validateStringLength('عنوان', body.title, 200) ||
      validateStringLength('توضیحات', body.description, 2000);
    if (strErr) return strErr;

    // Build update data
    const updateData: Record<string, unknown> = {};

    const allowedFields = [
      'title', 'description', 'status', 'priority',
      'assignedUserId',
      'leadId', 'dealId', 'customerId', 'propertyId',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // Handle date fields
    if (body.dueDate) {
      updateData.dueDate = new Date(body.dueDate);
    }

    // Handle status changes
    if (body.status === 'DONE' && existing.status !== 'DONE') {
      updateData.completedAt = new Date();
    } else if (body.status && body.status !== 'DONE') {
      updateData.completedAt = null;
    }

    const task = await db.task.update({
      where: { id },
      data: updateData,
    });

    // Fetch complete updated task
    const completeTask = await db.task.findUnique({
      where: { id },
      include: {
        assignedUser: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        lead: { select: { id: true, code: true, fullName: true } },
        deal: { select: { id: true, code: true, title: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_TASK,
      entityType: 'Task',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(serializeBigInt(completeTask));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Task PUT error:', error);
    return errorResponse(ERRORS.TASK_UPDATE_ERROR, 500);
  }
}

// ── DELETE /api/tasks/[id] — Soft delete a task ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'TASK_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const existing = await db.task.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(ERRORS.NOT_FOUND('وظیفه'), 404);
    }

    // Consultant scope — only delete own tasks
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId && existing.createdById !== userId) {
      return errorResponse('شما فقط وظایف خود را می‌توانید حذف کنید', 403);
    }

    // Soft delete via status change to CANCELLED (Task model doesn't have deletedAt)
    await db.task.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_TASK,
      entityType: 'Task',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'وظیفه با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Task DELETE error:', error);
    return errorResponse(ERRORS.TASK_DELETE_ERROR, 500);
  }
}
