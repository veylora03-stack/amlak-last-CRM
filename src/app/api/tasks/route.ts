import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  getSearchParams,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
  validateEnum,
  validateStringLength,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('Tasks');

// ── GET /api/tasks — List tasks with pagination and filters ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'TASK_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // Build filter conditions
    // C16 FIX: Exclude CANCELLED tasks by default (like tasks/today and tasks/overdue do)
    const where: Record<string, unknown> = { status: { notIn: ['CANCELLED'] } };

    // Consultant/Viewer scope — only see own tasks (assigned or created)
    if (role === 'CONSULTANT' || role === 'VIEWER') {
      where.OR = [
        { assignedUserId: userId },
        { createdById: userId },
      ];
    }

    // Status filter
    const status = params.get('status');
    if (status) where.status = status;

    // Priority filter
    const priority = params.get('priority');
    if (priority) where.priority = priority;

    // Assigned user filter
    const assignedUserId = params.get('assignedUserId');
    if (assignedUserId) where.assignedUserId = assignedUserId;

    // Lead filter
    const leadId = params.get('leadId');
    if (leadId) where.leadId = leadId;

    // Deal filter
    const dealId = params.get('dealId');
    if (dealId) where.dealId = dealId;

    // Customer filter
    const customerId = params.get('customerId');
    if (customerId) where.customerId = customerId;

    // Property filter
    const propertyId = params.get('propertyId');
    if (propertyId) where.propertyId = propertyId;

    // Search
    const search = params.get('search');
    if (search) {
      const searchConditions: Record<string, unknown>[] = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
      if (where.OR) {
        const existingOr = where.OR;
        delete where.OR;
        where.AND = [
          { OR: existingOr },
          { OR: searchConditions },
        ];
      } else {
        where.OR = searchConditions;
      }
    }

    const [tasks, total] = await Promise.all([
      db.task.findMany({
        where,
        skip,
        take,
        include: {
          assignedUser: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          lead: { select: { id: true, code: true, fullName: true } },
          deal: { select: { id: true, code: true, title: true } },
          customer: { select: { id: true, fullName: true, code: true } },
          property: { select: { id: true, code: true, title: true } },
        },
        orderBy: getOrderBy(request, { dueDate: 'asc' }),
      }),
      db.task.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(tasks), total, page, pageSize));
  } catch (error) {
    log.error('Tasks GET error:', error);
    return errorResponse(ERRORS.TASK_GET_ERROR, 500);
  }
}

// ── POST /api/tasks — Create a new task ──
export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'TASK_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── Required field validation ──
    if (!body.title || typeof body.title !== 'string' || body.title.trim() === '') {
      return errorResponse('عنوان وظیفه (title) الزامی است', 400);
    }

    // ── Enum validation ──
    const enumErr =
      validateEnum('وضعیت وظیفه', body.status, 'taskStatus') ||
      validateEnum('اولویت', body.priority, 'taskPriority');
    if (enumErr) return enumErr;

    // ── String length validation ──
    const strErr =
      validateStringLength('عنوان', body.title, 200) ||
      validateStringLength('توضیحات', body.description, 2000);
    if (strErr) return strErr;

    const task = await db.task.create({
      data: {
        title: body.title,
        description: body.description || null,
        status: body.status || 'TODO',
        priority: body.priority || 'MEDIUM',
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        assignedUserId: body.assignedUserId || null,
        createdById: userId,
        leadId: body.leadId || null,
        dealId: body.dealId || null,
        customerId: body.customerId || null,
        propertyId: body.propertyId || null,
      },
    });

    // Fetch complete task with relations
    const completeTask = await db.task.findUnique({
      where: { id: task.id },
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
      action: AUDIT_ACTIONS.CREATE_TASK,
      entityType: 'Task',
      entityId: task.id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(serializeBigInt(completeTask), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Tasks POST error:', error);
    return errorResponse(ERRORS.TASK_CREATE_ERROR, 500);
  }
}
