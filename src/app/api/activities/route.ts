import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  getBooleanFilter,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  getSearchParams,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
  validateEnum,
  validateStringLength,
  validateRange,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { executeAutomation } from '@/lib/automation-engine';

const log = createLogger('Activities');

// ── GET /api/activities — List activities with pagination and filters ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // Build filter conditions
    const where: Record<string, unknown> = { deletedAt: null };

    // Consultant scope — only see own activities
    if (role === 'CONSULTANT') {
      where.userId = userId;
    }

    // Type filter
    const type = params.get('type');
    if (type) where.type = type;

    // User filter
    const userIdFilter = params.get('userId');
    if (userIdFilter) where.userId = userIdFilter;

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

    // Completed filter
    const isCompleted = getBooleanFilter(params, 'isCompleted');
    if (isCompleted !== undefined) where.isCompleted = isCompleted;

    // Date range filters
    const startDateFrom = params.get('startDateFrom');
    if (startDateFrom) {
      where.startDate = { ...(where.startDate as object || {}), gte: new Date(startDateFrom) };
    }
    const startDateTo = params.get('startDateTo');
    if (startDateTo) {
      where.startDate = { ...(where.startDate as object || {}), lte: new Date(startDateTo) };
    }

    // Search
    const search = params.get('search');
    if (search) {
      where.OR = [
        { subject: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [activities, total] = await Promise.all([
      db.activity.findMany({
        where,
        skip,
        take,
        include: {
          user: { select: { id: true, name: true } },
          lead: { select: { id: true, code: true, fullName: true } },
          deal: { select: { id: true, code: true, title: true } },
          customer: { select: { id: true, fullName: true, code: true } },
          property: { select: { id: true, code: true, title: true } },
        },
        orderBy: getOrderBy(request, { startDate: 'desc' }),
      }),
      db.activity.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(serializeBigInt(activities), total, page, pageSize));
  } catch (error) {
    log.error('Activities GET error:', error);
    return errorResponse(ERRORS.ACTIVITY_GET_ERROR, 500);
  }
}

// ── POST /api/activities — Create a new activity ──
export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'ACTIVITY_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── Required field validation ──
    if (!body.subject || typeof body.subject !== 'string' || body.subject.trim() === '') {
      return errorResponse('موضوع فعالیت (subject) الزامی است', 400);
    }

    // ── At least one target must be specified ──
    if (!body.leadId && !body.dealId && !body.customerId && !body.propertyId) {
      return errorResponse(ERRORS.ACTIVITY_NO_TARGET, 400);
    }

    // ── Enum validation ──
    const enumErr = validateEnum('نوع فعالیت', body.type, 'activityType');
    if (enumErr) return enumErr;

    // ── String length validation ──
    const strErr =
      validateStringLength('موضوع', body.subject, 200) ||
      validateStringLength('توضیحات', body.description, 2000) ||
      validateStringLength('مکان', body.location, 200);
    if (strErr) return strErr;

    // ── Range validation ──
    const rangeErr = validateRange('مدت', body.duration, 0, 99999);
    if (rangeErr) return rangeErr;

    const activity = await db.activity.create({
      data: {
        type: body.type || 'NOTE',
        subject: body.subject,
        description: body.description || null,
        startDate: body.startDate ? new Date(body.startDate) : new Date(),
        endDate: body.endDate ? new Date(body.endDate) : null,
        duration: body.duration || null,
        location: body.location || null,
        isCompleted: body.isCompleted || false,
        completedAt: body.isCompleted ? new Date() : null,
        userId: userId,
        leadId: body.leadId || null,
        dealId: body.dealId || null,
        customerId: body.customerId || null,
        propertyId: body.propertyId || null,
      },
    });

    // Fetch complete activity with relations
    const completeActivity = await db.activity.findUnique({
      where: { id: activity.id },
      include: {
        user: { select: { id: true, name: true } },
        lead: { select: { id: true, code: true, fullName: true } },
        deal: { select: { id: true, code: true, title: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_ACTIVITY,
      entityType: 'Activity',
      entityId: activity.id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Trigger automation (non-blocking)
    executeAutomation('ACTIVITY_CREATED', {
      activityId: activity.id,
      userId,
      leadId: body.leadId || null,
      dealId: body.dealId || null,
      customerId: body.customerId || null,
      propertyId: body.propertyId || null,
    }).catch(() => {});

    return jsonResponse(serializeBigInt(completeActivity), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Activities POST error:', error);
    return errorResponse(ERRORS.ACTIVITY_CREATE_ERROR, 500);
  }
}
