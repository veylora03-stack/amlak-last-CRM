import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, getBooleanFilter, getPaginationParams, getSearchParams, paginatedResponse, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody, validateEnum, validateActiveFK } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('ContactLogs');

export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'CONTACT_LOG_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const where: Record<string, unknown> = {};

    // ── H7 FIX: Exclude soft-deleted contact logs by default ──
    where.deletedAt = null;

    // Consultant scope: only their contact logs
    if (role === 'CONSULTANT') {
      where.userId = userId;
    }

    // Customer filter
    const customerId = params.get('customerId');
    if (customerId) {
      where.customerId = customerId;
    }

    // Contact type filter
    const contactType = params.get('contactType');
    if (contactType) {
      where.contactType = contactType;
    }

    // Answered filter — use getBooleanFilter to handle "false" correctly
    const answeredFilter = getBooleanFilter(params, 'answered');
    if (answeredFilter !== undefined) {
      where.answered = answeredFilter;
    }

    // User filter (non-consultant can filter by user)
    const userIdParam = params.get('userId');
    if (userIdParam && role !== 'CONSULTANT') {
      where.userId = userIdParam;
    }

    // Date range filter
    const dateFrom = params.get('dateFrom');
    const dateTo = params.get('dateTo');
    if (dateFrom || dateTo) {
      const dateFilter: Record<string, unknown> = {};
      if (dateFrom) dateFilter.gte = new Date(dateFrom);
      if (dateTo) dateFilter.lte = new Date(dateTo);
      where.date = dateFilter;
    }

    // Search query
    const search = params.get('search');
    if (search) {
      where.OR = [
        { summary: { contains: search } },
        { customerResponse: { contains: search } },
        { result: { contains: search } },
        { nextAction: { contains: search } },
        { contactedPerson: { contains: search } },
      ];
    }

    const [logs, total] = await Promise.all([
      db.contactLog.findMany({
        where,
        skip,
        take,
        include: {
          customer: { select: { id: true, fullName: true, phonePrimary: true } },
          user: { select: { id: true, name: true } },
          attachments: true,
        },
        orderBy: { date: 'desc' },
      }),
      db.contactLog.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(decryptRelatedEntities(logs), total, page, pageSize));
  } catch (error) {
    log.error('Contact logs GET error:', error);
    return errorResponse(ERRORS.CONTACT_LOG_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'CONTACT_LOG_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('نوع تماس', body.contactType, 'contactType');
    if (enumErr) return enumErr;

    // Validate customerId is provided
    if (!body.customerId) {
      return errorResponse('شناسه مشتری الزامی است', 400);
    }

    // ── L7 FIX: Validate customerId exists AND is not soft-deleted ──
    const fkErr = await validateActiveFK(db.customer, body.customerId, 'مشتری');
    if (fkErr) return fkErr;

    const contactLog = await db.contactLog.create({
      data: {
        customerId: body.customerId,
        date: body.date ? new Date(body.date) : new Date(),
        contactType: body.contactType || 'OUTBOUND_CALL',
        answered: body.answered || false,
        contactedPerson: body.contactedPerson || null,
        summary: body.summary || null,
        customerResponse: body.customerResponse || null,
        result: body.result || null,
        cooperationStatus: body.cooperationStatus || null,
        nextAction: body.nextAction || null,
        nextFollowUpDate: body.nextFollowUpDate ? new Date(body.nextFollowUpDate) : null,
        userId: userId, // Use session userId, not body.userId
      },
    });

    // Update customer last contact date and next follow up
    await db.customer.update({
      where: { id: body.customerId },
      data: {
        lastContactDate: new Date(),
        nextFollowUpDate: body.nextFollowUpDate ? new Date(body.nextFollowUpDate) : undefined,
      },
    });

    // When nextFollowUpDate is provided, also create a followup record
    if (body.nextFollowUpDate) {
      await db.followUp.create({
        data: {
          customerId: body.customerId,
          type: body.nextAction || 'عمومی',
          description: body.summary ? `پیگیری پس از تماس: ${body.summary}` : 'پیگیری پس از تماس',
          dueDate: new Date(body.nextFollowUpDate),
          completed: false,
          userId: userId,
        },
      });
    }

    // Update divarCustomerInfo.contacted if this is a DIVAR customer (first contact)
    try {
      const customerWithSource = await db.customer.findUnique({
        where: { id: body.customerId },
        include: { source: true, divarInfo: true },
      });
      if (customerWithSource?.source?.source === 'DIVAR' && customerWithSource?.divarInfo && !customerWithSource.divarInfo.contacted) {
        await db.divarCustomerInfo.update({
          where: { customerId: body.customerId },
          data: {
            contacted: true,
            firstContactMethod: body.contactType || null,
          },
        });
      }
    } catch (divarUpdateError) {
      log.error('Divar info update error (non-blocking):', divarUpdateError);
    }

    // Add audit log for creation
    await createAuditLog({
      userId: userId,
      action: AUDIT_ACTIONS.CREATE_CONTACT_LOG,
      entityType: 'ContactLog',
      entityId: contactLog.id,
      newValue: JSON.stringify(serializeBigInt(contactLog)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Fetch complete contact log with relations
    const completeLog = await db.contactLog.findUnique({
      where: { id: contactLog.id },
      include: {
        customer: { select: { fullName: true, phonePrimary: true } },
        user: { select: { name: true } },
      },
    });

    return jsonResponse(decryptRelatedEntities(completeLog), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Contact logs POST error:', error);
    return errorResponse('خطا در ثبت تماس جدید', 500);
  }
}
