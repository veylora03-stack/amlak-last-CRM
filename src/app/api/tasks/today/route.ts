import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  getPaginationParams,
  paginatedResponse,
  serializeBigInt,
  getIranToday,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';

const log = createLogger('TasksToday');

// ── GET /api/tasks/today — Get tasks due today (Iran timezone) ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'TASK_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { today, tomorrow } = getIranToday();

    const where: Record<string, unknown> = {
      dueDate: { gte: today, lt: tomorrow },
      status: { notIn: ['DONE', 'CANCELLED'] },
    };

    // Consultant scope
    if (role === 'CONSULTANT') {
      where.OR = [
        { assignedUserId: userId },
        { createdById: userId },
      ];
    }

    const { page, pageSize, skip, take } = getPaginationParams(request);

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
        orderBy: { priority: 'desc' },
      }),
      db.task.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(tasks), total, page, pageSize));
  } catch (error) {
    log.error('Tasks today GET error:', error);
    return errorResponse(ERRORS.TASK_GET_ERROR, 500);
  }
}
