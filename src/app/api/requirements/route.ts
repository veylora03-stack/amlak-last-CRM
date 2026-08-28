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
  validateEnum,
  validateActiveFK,
  validateStringLength,
  validateRange,
  validateMinMax,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Requirements');

export async function GET(request: NextRequest) {
  try {
    // AUTH: require REQUIREMENT_READ permission
    const authResult = await requirePermission(request, 'REQUIREMENT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const isDeleted = params.get('isDeleted') === 'true';
    const where: Record<string, unknown> = {};

    // ── M3 FIX: Use deletedAt for soft-delete detection, separate from isActive business status ──
    if (isDeleted) {
      where.deletedAt = { not: null };
    } else {
      where.deletedAt = null;
      where.status = { notIn: ['ARCHIVED'] };
    }

    // CONSULTANT SCOPE: filter to only their items
    if (role === 'CONSULTANT') {
      where.consultantId = userId;
    }

    // Requirement type filter
    const requirementType = params.get('requirementType');
    if (requirementType) {
      where.requirementType = requirementType;
    }

    // Property type filter
    const propertyType = params.get('propertyType');
    if (propertyType) {
      where.propertyType = propertyType;
    }

    // Status filter
    const status = params.get('status');
    if (status) {
      where.status = status;
    }

    // Customer filter
    const customerId = params.get('customerId');
    if (customerId) {
      where.customerId = customerId;
    }

    // Consultant filter (explicit override, only if user is not already filtered by consultant scope)
    const consultantId = params.get('consultantId');
    if (consultantId && role !== 'CONSULTANT') {
      where.consultantId = consultantId;
    }

    // Urgency filter — safeParseInt: invalid input is skipped, never NaN (500)
    const minUrgency = safeParseInt(params.get('minUrgency'));
    if (minUrgency !== undefined) {
      where.urgency = { gte: minUrgency };
    }

    // Search query with searchBy support
    const search = params.get('search');
    const searchBy = params.get('searchBy') || 'all';
    if (search) {
      if (searchBy === 'code') {
        where.OR = [{ code: { contains: search } }];
      } else if (searchBy === 'customer') {
        where.OR = [{ customer: { fullName: { contains: search } } }];
      } else if (searchBy === 'description') {
        where.OR = [{ description: { contains: search } }];
      } else {
        // all — search across all fields
        where.OR = [
          { code: { contains: search } },
          { description: { contains: search } },
          { customer: { fullName: { contains: search } } },
        ];
      }
    }

    // Region filter (via relation)
    const regionId = params.get('regionId');
    if (regionId) {
      where.regions = { some: { regionId } };
    }

    // Neighborhood filter (via relation)
    const neighborhoodId = params.get('neighborhoodId');
    if (neighborhoodId) {
      where.neighborhoods = { some: { neighborhoodId } };
    }

    // Direction filter
    const direction = params.get('direction');
    if (direction) {
      where.preferredDirections = { contains: direction };
    }

    // Area range filters — requirement.maxArea >= minFilter AND requirement.minArea <= maxFilter
    // safeParseInt: invalid input is skipped, never NaN (500)
    const minArea = safeParseInt(params.get('minArea'));
    if (minArea !== undefined) {
      where.maxArea = { gte: minArea };
    }
    const maxArea = safeParseInt(params.get('maxArea'));
    if (maxArea !== undefined) {
      where.minArea = { lte: maxArea };
    }

    // Budget range filters — apply to the correct budget fields based on requirementType
    const minBudget = params.get('minBudget');
    const maxBudget = params.get('maxBudget');
    if (minBudget || maxBudget) {
      const minB = minBudget ? BigInt(minBudget) : null;
      const maxB = maxBudget ? BigInt(maxBudget) : null;
      if (requirementType === 'RENT') {
        // RENT only — filter on mortgage/rent fields
        if (minB) where.maxMortgage = { gte: minB };
        if (maxB) where.minMortgage = { lte: maxB };
      } else if (requirementType === 'BUY') {
        // BUY only — filter on buy budget fields
        if (minB) where.maxBuyBudget = { gte: minB };
        if (maxB) where.minBuyBudget = { lte: maxB };
      } else {
        // No type specified — use OR to search both RENT and BUY paths
        const rentConditions: Record<string, unknown> = { requirementType: 'RENT' };
        const buyConditions: Record<string, unknown> = { requirementType: 'BUY' };
        if (minB) { rentConditions.maxMortgage = { gte: minB }; buyConditions.maxBuyBudget = { gte: minB }; }
        if (maxB) { rentConditions.minMortgage = { lte: maxB }; buyConditions.minBuyBudget = { lte: maxB }; }
        where.OR = [rentConditions, buyConditions];
      }
    }

    // NEAR DEADLINE FIX: combine properly with existing status filter
    const nearDeadline = params.get('nearDeadline');
    if (nearDeadline === 'true') {
      const nearDeadlineStatuses = { notIn: ['DEAL_DONE', 'CANCELLED', 'ARCHIVED', 'DEADLINE_EXPIRED'] };
      const deadlineFilter = { lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) };

      if (where.status) {
        // Keep existing status filter AND add nearDeadline condition
        where.AND = [
          { status: where.status },
          { status: nearDeadlineStatuses },
          { deadline: deadlineFilter },
        ];
        delete where.status;
      } else {
        where.status = nearDeadlineStatuses;
        where.deadline = deadlineFilter;
      }
    }

    // Bedroom filter
    const bedrooms = safeParseInt(params.get('bedrooms'));
    if (bedrooms !== undefined) {
      where.minBedrooms = { lte: bedrooms };
      where.maxBedrooms = { gte: bedrooms };
    }

    const [requirements, total] = await Promise.all([
      db.customerRequirement.findMany({
        where,
        skip,
        take,
        include: {
          customer: {
            select: { id: true, fullName: true, phonePrimary: true },
          },
          consultant: { select: { id: true, name: true } },
          reviewer: { select: { id: true, name: true } },
          regions: { include: { region: true } },
          neighborhoods: { include: { neighborhood: true } },
          requiredAmenities: true,
          matches: {
            include: {
              property: { select: { id: true, code: true, title: true } },
            },
          },
        },
        orderBy: getOrderBy(request),
      }),
      db.customerRequirement.count({ where }),
    ]);

    // Decrypt nested customer phone fields — otherwise phonePrimary would be
    // returned to the client still encrypted (inconsistent with other routes).
    return jsonResponse(paginatedResponse(serializeBigInt(decryptRelatedEntities(requirements)), total, page, pageSize));
  } catch (error) {
    log.error('Requirements GET error:', error);
    return errorResponse('خطا در دریافت لیست درخواست‌ها', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    // AUTH: require REQUIREMENT_CREATE permission
    const authResult = await requirePermission(request, 'REQUIREMENT_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('نوع درخواست', body.requirementType, 'requirementType')
      || validateEnum('نوع ملک', body.propertyType, 'propertyType')
      || validateEnum('وضعیت درخواست', body.status, 'requirementStatus');
    if (enumErr) return enumErr;

    // CUSTOMER ID VALIDATION: validate that customerId is provided and customer exists
    if (!body.customerId) {
      return errorResponse('شناسه مشتری الزامی است', 400);
    }
    // ── L7 FIX: Validate customerId exists AND is not soft-deleted ──
    const customerFkErr = await validateActiveFK(db.customer, body.customerId, 'مشتری');
    if (customerFkErr) return customerFkErr;

    // ── H3+H4 FIX: Atomic creation with code retry + transaction for all secondary creates ──
    const requirement = await createWithCode('R-', 'requirement', async (code) => {
      return await db.$transaction(async (tx) => {
        const req = await tx.customerRequirement.create({
          data: {
            code,
            customerId: body.customerId,
            requirementType: body.requirementType || 'RENT',
            propertyType: body.propertyType || null,
            minArea: body.minArea || null,
            maxArea: body.maxArea || null,
            preferredArea: body.preferredArea || null,
            minBedrooms: body.minBedrooms || null,
            maxBedrooms: body.maxBedrooms || null,
            preferredBedrooms: body.preferredBedrooms || null,
            allowedFloors: body.allowedFloors || null,
            disallowedFloors: body.disallowedFloors || null,
            minYearBuilt: body.minYearBuilt || null,
            maxYearBuilt: body.maxYearBuilt || null,
            preferredDirections: body.preferredDirections || null,
            minBuyBudget: body.minBuyBudget ? BigInt(body.minBuyBudget) : null,
            maxBuyBudget: body.maxBuyBudget ? BigInt(body.maxBuyBudget) : null,
            minMortgage: body.minMortgage ? BigInt(body.minMortgage) : null,
            maxMortgage: body.maxMortgage ? BigInt(body.maxMortgage) : null,
            minRent: body.minRent ? BigInt(body.minRent) : null,
            maxRent: body.maxRent ? BigInt(body.maxRent) : null,
            convertible: body.convertible || false,
            parkingRequired: body.parkingRequired || false,
            elevatorRequired: body.elevatorRequired || false,
            storageRequired: body.storageRequired || false,
            balconyRequired: body.balconyRequired || false,
            requiredFeatures: body.requiredFeatures || null,
            preferredFeatures: body.preferredFeatures || null,
            unacceptableItems: body.unacceptableItems || null,
            occupantCount: body.occupantCount || null,
            familyOrSingle: body.familyOrSingle || null,
            petAllowed: body.petAllowed || false,
            description: body.description || null,
            urgency: body.urgency || 0,
            deadline: body.deadline ? new Date(body.deadline) : null,
            deadlineReason: body.deadlineReason || null,
            status: body.status || 'NEW',
            consultantId: body.consultantId || userId,
          },
        });

        // ── H4: Regions/neighborhoods/amenities inside transaction (atomic) ──
        if (body.regions && Array.isArray(body.regions) && body.regions.length > 0) {
          await tx.requirementRegion.createMany({
            data: body.regions.map((regionId: string) => ({
              requirementId: req.id,
              regionId,
            })),
          });
        }

        if (body.neighborhoods && Array.isArray(body.neighborhoods) && body.neighborhoods.length > 0) {
          await tx.requirementNeighborhood.createMany({
            data: body.neighborhoods.map((neighborhoodId: string) => ({
              requirementId: req.id,
              neighborhoodId,
            })),
          });
        }

        if (body.requiredAmenities && Array.isArray(body.requiredAmenities) && body.requiredAmenities.length > 0) {
          await tx.requirementAmenity.createMany({
            data: body.requiredAmenities.map((amenity: { amenity: string; isRequired?: boolean } | string) => ({
              requirementId: req.id,
              amenity: typeof amenity === 'string' ? amenity : amenity.amenity,
              isRequired: typeof amenity === 'string' ? true : (amenity.isRequired !== undefined ? amenity.isRequired : true),
            })),
          });
        }

        return req;
      });
    });

    // Fetch complete requirement with relations
    const completeRequirement = await db.customerRequirement.findUnique({
      where: { id: requirement.id },
      include: {
        customer: true,
        consultant: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        regions: { include: { region: true } },
        neighborhoods: { include: { neighborhood: true } },
        requiredAmenities: true,
      },
    });

    // AUDIT: use createAuditLog with AUDIT_ACTIONS and userId from session
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_REQUIREMENT,
      entityType: 'Requirement',
      entityId: requirement.id,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Decrypt nested customer phone fields before sending to client
    return jsonResponse(serializeBigInt(decryptRelatedEntities(completeRequirement)), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Requirements POST error:', error);
    return errorResponse('خطا در ایجاد درخواست جدید', 500);
  }
}
