import { db } from '@/lib/db';
import {
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  getPaginationParams,
  getSearchParams,
  paginatedResponse,
  getOrderBy,
  jsonResponse,
  errorResponse,
  createWithCode,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
  validateActiveFK,
  validateEnum,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Contracts');

export async function GET(request: NextRequest) {
  try {
    // AUTH: require CONTRACT_READ permission
    const authResult = await requirePermission(request, 'CONTRACT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const isDeleted = params.get('isDeleted') === 'true';
    const where: Record<string, unknown> = {};

    if (isDeleted) {
      where.status = 'ARCHIVED';
    } else {
      where.status = { not: 'ARCHIVED' };
      // DATA INTEGRITY FIX: Exclude soft-deleted contracts from the default list
      where.deletedAt = null;
    }

    // CONSULTANT SCOPE: filter to only their items
    if (role === 'CONSULTANT') {
      where.consultantId = userId;
    }

    // Status filter
    const status = params.get('status');
    if (status) {
      where.status = status;
    }

    // Property filter
    const propertyId = params.get('propertyId');
    if (propertyId) {
      where.propertyId = propertyId;
    }

    // Landlord filter
    const landlordId = params.get('landlordId');
    if (landlordId) {
      where.landlordId = landlordId;
    }

    // Tenant filter
    const tenantId = params.get('tenantId');
    if (tenantId) {
      where.tenantId = tenantId;
    }

    // Consultant filter (explicit override, only if not already filtered by consultant scope)
    const consultantId = params.get('consultantId');
    if (consultantId && role !== 'CONSULTANT') {
      where.consultantId = consultantId;
    }

    // Search query — the UI promises «کد، ملک، مالک یا مستأجر», so the
    // property title/code must be part of the search (it wasn't before).
    const search = params.get('search');
    if (search) {
      where.OR = [
        { code: { contains: search } },
        { description: { contains: search } },
        { conditions: { contains: search } },
        { landlord: { fullName: { contains: search } } },
        { tenant: { fullName: { contains: search } } },
        { property: { title: { contains: search } } },
        { property: { code: { contains: search } } },
      ];
    }

    // Date range filter
    const startDateFrom = params.get('startDateFrom');
    const startDateTo = params.get('startDateTo');
    if (startDateFrom || startDateTo) {
      const dateFilter: Record<string, unknown> = {};
      if (startDateFrom) dateFilter.gte = new Date(startDateFrom);
      if (startDateTo) dateFilter.lte = new Date(startDateTo);
      where.startDate = dateFilter;
    }

    // End date range filter
    const endDateFrom = params.get('endDateFrom');
    const endDateTo = params.get('endDateTo');
    if (endDateFrom || endDateTo) {
      const dateFilter: Record<string, unknown> = {};
      if (endDateFrom) dateFilter.gte = new Date(endDateFrom);
      if (endDateTo) dateFilter.lte = new Date(endDateTo);
      where.endDate = dateFilter;
    }

    // NEAR END FIX: properly combine status + nearEndMonths filters with AND logic
    // safeParseInt: invalid input is skipped, never NaN (which would corrupt the date)
    const nearEndMonths = safeParseInt(params.get('nearEndMonths'));
    if (nearEndMonths !== undefined) {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + nearEndMonths);

      // Build the nearEnd conditions: endDate <= future AND status in [ACTIVE, NEAR_END]
      const nearEndFilter = {
        endDate: { lte: futureDate },
        status: { in: ['ACTIVE', 'NEAR_END'] },
      };

      // Collect all existing flat where conditions into AND array
      const existingConditions: Record<string, unknown>[] = [];
      for (const [key, value] of Object.entries(where)) {
        existingConditions.push({ [key]: value });
      }

      // Combine: AND = [existing conditions + nearEnd conditions]
      // This ensures both user filters AND nearEnd logic are enforced together
      where.AND = [...existingConditions, nearEndFilter];

      // Clear the flat keys since they're now in AND
      for (const key of Object.keys(where)) {
        if (key !== 'AND') delete where[key];
      }
    }

    const [contracts, total] = await Promise.all([
      db.rentalContract.findMany({
        where,
        skip,
        take,
        include: {
          property: { select: { id: true, code: true, title: true, address: true } },
          landlord: { select: { id: true, fullName: true, phonePrimary: true } },
          tenant: { select: { id: true, fullName: true, phonePrimary: true } },
          consultant: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          requirement: { select: { id: true, code: true } },
          followUps: {
            where: { completed: false },
            orderBy: { dueDate: 'asc' },
            take: 5,
          },
        },
        orderBy: getOrderBy(request),
      }),
      db.rentalContract.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(decryptRelatedEntities(contracts), total, page, pageSize));
  } catch (error) {
    log.error('Contracts GET error:', error);
    return errorResponse(ERRORS.CONTRACT_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    // AUTH: require CONTRACT_CREATE permission
    const authResult = await requirePermission(request, 'CONTRACT_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('وضعیت قرارداد', body.status, 'contractStatus')
      || validateEnum('روش پرداخت', body.paymentMethod, 'paymentMethod');
    if (enumErr) return enumErr;

    // startDate < endDate VALIDATION
    if (body.startDate && body.endDate) {
      const start = new Date(body.startDate);
      const end = new Date(body.endDate);
      if (start >= end) {
        return errorResponse('تاریخ شروع باید قبل از تاریخ پایان باشد', 400);
      }
    } else {
      return errorResponse('تاریخ شروع و پایان الزامی است', 400);
    }

    // FOREIGN KEY VALIDATION: validate propertyId, landlordId, tenantId exist
    if (!body.propertyId) {
      return errorResponse('شناسه ملک الزامی است', 400);
    }
    // ── L7 FIX: Validate FK entities exist AND are not soft-deleted ──
    const propertyFkErr = await validateActiveFK(db.property, body.propertyId, 'ملک');
    if (propertyFkErr) return propertyFkErr;

    if (!body.landlordId) {
      return errorResponse('شناسه موجر الزامی است', 400);
    }
    const landlordFkErr = await validateActiveFK(db.customer, body.landlordId, 'موجر');
    if (landlordFkErr) return landlordFkErr;

    if (!body.tenantId) {
      return errorResponse('شناسه مستأجر الزامی است', 400);
    }
    const tenantFkErr = await validateActiveFK(db.customer, body.tenantId, 'مستأجر');
    if (tenantFkErr) return tenantFkErr;

    // ── H3 FIX: Use createWithCode for retry-on-collision safety ──
    const contract = await createWithCode('CN-', 'contract', async (code) => {
      return await db.rentalContract.create({
        data: {
          code,
          propertyId: body.propertyId,
          landlordId: body.landlordId,
          tenantId: body.tenantId,
          consultantId: body.consultantId || userId,
          requirementId: body.requirementId || null,
          startDate: new Date(body.startDate),
          endDate: new Date(body.endDate),
          evacuationDate: body.evacuationDate ? new Date(body.evacuationDate) : null,
          deliveryDate: body.deliveryDate ? new Date(body.deliveryDate) : null,
          durationMonths: body.durationMonths || 12,
          mortgageAmount: body.mortgageAmount && body.mortgageAmount !== '' ? BigInt(body.mortgageAmount) : BigInt(0),
          rentAmount: body.rentAmount && body.rentAmount !== '' ? BigInt(body.rentAmount) : BigInt(0),
          paymentMethod: body.paymentMethod || null,
          conditions: body.conditions || null,
          description: body.description || null,
          status: body.status || 'ACTIVE',
          isExtended: body.isExtended || false,
          scanFile: body.scanFile || null,
          createdById: userId,
        },
      });
    });

    // Fetch complete contract with relations
    const completeContract = await db.rentalContract.findUnique({
      where: { id: contract.id },
      include: {
        property: true,
        landlord: true,
        tenant: true,
        consultant: { select: { id: true, name: true, email: true } },
        requirement: true,
      },
    });

    // AUDIT: use createAuditLog with userId from session
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_CONTRACT,
      entityType: 'Contract',
      entityId: contract.id,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Update linked property's rentalInfo.fileStatus when contract is created
    if (body.propertyId) {
      try {
        const rentalInfo = await db.rentalInfo.findUnique({
          where: { propertyId: body.propertyId },
        });
        if (rentalInfo) {
          await db.rentalInfo.update({
            where: { propertyId: body.propertyId },
            data: { fileStatus: 'RENTED_BY_US' },
          });
        }
      } catch (propertyUpdateError) {
        log.error('Property status update error (non-blocking):', propertyUpdateError);
      }
    }

    return jsonResponse(decryptRelatedEntities(completeContract), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Contracts POST error:', error);
    return errorResponse('خطا در ایجاد قرارداد جدید', 500);
  }
}
