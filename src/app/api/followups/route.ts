import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, getBooleanFilter, getPaginationParams, getOrderBy, getSearchParams, paginatedResponse, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody, getIranToday, validateActiveFK } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Followups');

export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'FOLLOWUP_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const where: Record<string, unknown> = {};

    // ── H7 FIX: Exclude soft-deleted followups by default ──
    where.deletedAt = null;

    // Consultant scope: only their followups
    if (role === 'CONSULTANT') {
      where.userId = userId;
    }

    // Completed filter — use getBooleanFilter to handle "false" correctly
    const completedFilter = getBooleanFilter(params, 'completed');
    if (completedFilter !== undefined) {
      where.completed = completedFilter;
    }

    // Customer filter
    const customerId = params.get('customerId');
    if (customerId) {
      where.customerId = customerId;
    }

    // Contract filter
    const contractId = params.get('contractId');
    if (contractId) {
      where.contractId = contractId;
    }

    // User filter (non-consultant can filter by user)
    const userIdParam = params.get('userId');
    if (userIdParam && role !== 'CONSULTANT') {
      where.userId = userIdParam;
    }

    // Type filter
    const type = params.get('type');
    if (type) {
      where.type = type;
    }

    // Due date filter (today, overdue, upcoming)
    const dueFilter = params.get('due');
    if (dueFilter) {
      // ── M4 FIX: Use Iran timezone for date boundary checks ──
      const { today, tomorrow } = getIranToday();

      if (dueFilter === 'today') {
        where.dueDate = { gte: today, lt: tomorrow };
        where.completed = false;
      } else if (dueFilter === 'overdue') {
        where.dueDate = { lt: today };
        where.completed = false;
      } else if (dueFilter === 'upcoming') {
        const nextWeek = new Date(today);
        nextWeek.setDate(nextWeek.getDate() + 7);
        where.dueDate = { gte: today, lt: nextWeek };
        where.completed = false;
      }
    }

    // Date range filter
    const dueDateFrom = params.get('dueDateFrom');
    const dueDateTo = params.get('dueDateTo');
    if (dueDateFrom || dueDateTo) {
      const dateFilter: Record<string, unknown> = {};
      if (dueDateFrom) dateFilter.gte = new Date(dueDateFrom);
      if (dueDateTo) dateFilter.lte = new Date(dueDateTo);
      where.dueDate = dateFilter;
    }

    const [followups, total] = await Promise.all([
      db.followUp.findMany({
        where,
        skip,
        take,
        include: {
          customer: { select: { id: true, fullName: true, phonePrimary: true } },
          contract: { select: { id: true, code: true } },
          user: { select: { id: true, name: true } },
        },
        orderBy: getOrderBy(request, { dueDate: 'asc' }),
      }),
      db.followUp.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(decryptRelatedEntities(followups), total, page, pageSize));
  } catch (error) {
    log.error('Followups GET error:', error);
    return errorResponse(ERRORS.FOLLOWUP_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'FOLLOWUP_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const body = await parseRequestBody(request);

    // Validate dueDate is provided
    if (!body.dueDate) {
      return errorResponse('تاریخ سررسید الزامی است', 400);
    }

    // Validate FK if provided — customerId or contractId is optional but recommended
    // (properties may not have a linked landlord yet, so we allow followups without them)

    // ── Validate FK entities exist ──
    // For followups, we only check existence (not soft-delete status)
    // because followups can be created for archived customers too
    // (you might want to follow up on an archived customer to re-engage them)
    if (body.customerId) {
      const customer = await db.customer.findUnique({ where: { id: body.customerId } });
      if (!customer) {
        return errorResponse('مشتری یافت نشد', 404);
      }
    }
    if (body.contractId) {
      const contract = await db.rentalContract.findUnique({ where: { id: body.contractId } });
      if (!contract) {
        return errorResponse('قرارداد یافت نشد', 404);
      }
    }

    const followup = await db.followUp.create({
      data: {
        customerId: body.customerId || null,
        contractId: body.contractId || null,
        propertyId: body.propertyId || null,
        type: body.type || 'عمومی',
        description: body.description || null,
        dueDate: new Date(body.dueDate),
        completed: body.completed || false,
        completedAt: body.completedAt ? new Date(body.completedAt) : null,
        userId: userId, // Use session userId, not body.userId
        contactedPerson: body.contactedPerson || null,
        wasAnswered: body.wasAnswered || false,
        callResult: body.callResult || null,
        callSummary: body.callSummary || null,
      },
    });

    // Update customer nextFollowUpDate if followup is for a customer
    // ── M4 FIX: Use Iran timezone for date comparison ──
    if (body.customerId) {
      const { today } = getIranToday();
      const dueDate = new Date(body.dueDate);
      if (dueDate >= today) {
        await db.customer.update({
          where: { id: body.customerId },
          data: { nextFollowUpDate: dueDate },
        });
      }
    }

    // Add audit log for followup creation
    await createAuditLog({
      userId: userId,
      action: AUDIT_ACTIONS.CREATE_FOLLOWUP,
      entityType: 'FollowUp',
      entityId: followup.id,
      newValue: JSON.stringify(serializeBigInt(followup)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Fetch complete followup with relations
    const completeFollowup = await db.followUp.findUnique({
      where: { id: followup.id },
      include: {
        customer: { select: { fullName: true, phonePrimary: true } },
        contract: { select: { code: true } },
        user: { select: { name: true } },
      },
    });

    return jsonResponse(decryptRelatedEntities(completeFollowup), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Followups POST error:', error);
    return errorResponse('خطا در ایجاد پیگیری جدید', 500);
  }
}
