import { db } from '@/lib/db';
import {
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  jsonResponse,
  errorResponse,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
  validateEnum,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Requirement');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // AUTH: require REQUIREMENT_READ permission
    const authResult = await requirePermission(request, 'REQUIREMENT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const requirement = await db.customerRequirement.findUnique({
      where: { id },
      include: {
        customer: {
          include: {
            roles: true,
            source: true,
          },
        },
        consultant: { select: { id: true, name: true } },
        reviewer: { select: { id: true, name: true } },
        regions: { include: { region: true } },
        neighborhoods: { include: { neighborhood: true } },
        requiredAmenities: true,
        matches: {
          include: {
            property: {
              include: {
                region: true,
                neighborhood: true,
                rentalInfo: true,
                saleInfo: true,
              },
            },
          },
          orderBy: { matchScore: 'desc' },
        },
        contract: {
          include: {
            property: { select: { code: true, title: true } },
            landlord: { select: { fullName: true } },
            tenant: { select: { fullName: true } },
          },
        },
      },
    });

    // CONSULTANT SCOPE: can only view their own requirements
    // ── M3 FIX: Check soft-delete — deletedAt set means requirement is archived/deleted ──
    if (!requirement || requirement.deletedAt) {
      return errorResponse('درخواست یافت نشد', 404);
    }
    if (role === 'CONSULTANT' && requirement.consultantId !== userId) {
      return errorResponse('شما دسترسی به این درخواست ندارید', 403);
    }

    return jsonResponse(decryptRelatedEntities(requirement));
  } catch (error) {
    log.error('Requirement GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات درخواست', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // AUTH: require REQUIREMENT_UPDATE permission
    const authResult = await requirePermission(request, 'REQUIREMENT_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('نوع درخواست', body.requirementType, 'requirementType')
      || validateEnum('نوع ملک', body.propertyType, 'propertyType')
      || validateEnum('وضعیت درخواست', body.status, 'requirementStatus');
    if (enumErr) return enumErr;

    // Check requirement exists
    const existing = await db.customerRequirement.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('درخواست یافت نشد', 404);
    }
    // ── M3 FIX: Soft-deleted requirements can only be touched by a restore
    // request (archive module sends { deletedAt: null }) — ADMIN/MANAGER only. ──
    const isRestoreRequest = (role === 'ADMIN' || role === 'MANAGER') && (body.deletedAt === null || body.deletedAt === '');
    if (existing.deletedAt && !isRestoreRequest) {
      return errorResponse('درخواست یافت نشد', 404);
    }

    // CONSULTANT SCOPE: can only update their own requirements
    if (role === 'CONSULTANT' && existing.consultantId !== userId) {
      return errorResponse('شما دسترسی به این درخواست ندارید', 403);
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    const allowedFields = [
      'requirementType', 'propertyType', 'minArea', 'maxArea', 'preferredArea',
      'minBedrooms', 'maxBedrooms', 'preferredBedrooms', 'allowedFloors',
      'disallowedFloors', 'minFloor', 'maxFloor', 'minUnitsPerFloor', 'maxUnitsPerFloor',
      'minYearBuilt', 'maxYearBuilt', 'preferredDirections',
      'bathroomType', 'floorType', 'renovatedRequired',
      'minStorageCount', 'minStorageArea', 'maxStorageArea',
      'minBalconyArea', 'maxBalconyArea', 'minBalconyCount', 'totalUnits',
      'minPassageWidth', 'maxPassageWidth',
      'convertible', 'parkingRequired', 'elevatorRequired', 'storageRequired',
      'balconyRequired', 'requiredFeatures', 'preferredFeatures',
      'unacceptableItems', 'occupantCount', 'familyOrSingle', 'petAllowed',
      'description', 'urgency', 'deadlineReason', 'status', 'consultantId',
      'isActive',
    ];

    // ── RESTORE FIX: clearing deletedAt brings the requirement back into the list ──
    if (isRestoreRequest) {
      updateData.deletedAt = null;
      updateData.isActive = true;
    }

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // BigInt fields
    if (body.minBuyBudget !== undefined) {
      updateData.minBuyBudget = body.minBuyBudget ? BigInt(body.minBuyBudget) : null;
    }
    if (body.maxBuyBudget !== undefined) {
      updateData.maxBuyBudget = body.maxBuyBudget ? BigInt(body.maxBuyBudget) : null;
    }
    if (body.minMortgage !== undefined) {
      updateData.minMortgage = body.minMortgage ? BigInt(body.minMortgage) : null;
    }
    if (body.maxMortgage !== undefined) {
      updateData.maxMortgage = body.maxMortgage ? BigInt(body.maxMortgage) : null;
    }
    if (body.minRent !== undefined) {
      updateData.minRent = body.minRent ? BigInt(body.minRent) : null;
    }
    if (body.maxRent !== undefined) {
      updateData.maxRent = body.maxRent ? BigInt(body.maxRent) : null;
    }

    // Date fields
    if (body.deadline) {
      updateData.deadline = new Date(body.deadline);
    }
    if (body.reviewedAt) {
      updateData.reviewedAt = new Date(body.reviewedAt);
    }
    if (body.reviewerId) {
      updateData.reviewerId = body.reviewerId;
    }

    // DATA INTEGRITY FIX: Wrap all write operations in a transaction so they succeed or fail atomically
    await db.$transaction(async (tx) => {
      await tx.customerRequirement.update({
        where: { id },
        data: updateData,
      });

      // Update region relations if provided — use createMany
      if (body.regions && Array.isArray(body.regions)) {
        await tx.requirementRegion.deleteMany({ where: { requirementId: id } });
        if (body.regions.length > 0) {
          await tx.requirementRegion.createMany({
            data: body.regions.map((regionId: string) => ({
              requirementId: id,
              regionId,
            })),
          });
        }
      }

      // Update neighborhood relations if provided — use createMany
      if (body.neighborhoods && Array.isArray(body.neighborhoods)) {
        await tx.requirementNeighborhood.deleteMany({ where: { requirementId: id } });
        if (body.neighborhoods.length > 0) {
          await tx.requirementNeighborhood.createMany({
            data: body.neighborhoods.map((neighborhoodId: string) => ({
              requirementId: id,
              neighborhoodId,
            })),
          });
        }
      }

      // Update required amenities if provided — use createMany
      if (body.requiredAmenities && Array.isArray(body.requiredAmenities)) {
        await tx.requirementAmenity.deleteMany({ where: { requirementId: id } });
        if (body.requiredAmenities.length > 0) {
          await tx.requirementAmenity.createMany({
            data: body.requiredAmenities.map((amenity: { amenity: string; isRequired?: boolean } | string) => ({
              requirementId: id,
              amenity: typeof amenity === 'string' ? amenity : amenity.amenity,
              isRequired: typeof amenity === 'string' ? true : (amenity.isRequired !== undefined ? amenity.isRequired : true),
            })),
          });
        }
      }
    });

    // Fetch complete updated requirement
    const completeRequirement = await db.customerRequirement.findUnique({
      where: { id },
      include: {
        customer: true,
        consultant: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        regions: { include: { region: true } },
        neighborhoods: { include: { neighborhood: true } },
        requiredAmenities: true,
      },
    });

    // AUDIT: use createAuditLog with userId from session
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_REQUIREMENT,
      entityType: 'Requirement',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(decryptRelatedEntities(completeRequirement));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Requirement PUT error:', error);
    return errorResponse('خطا در به‌روزرسانی درخواست', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // AUTH: require REQUIREMENT_DELETE permission
    const authResult = await requirePermission(request, 'REQUIREMENT_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // Check existence BEFORE doing soft-delete
    const existing = await db.customerRequirement.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('درخواست یافت نشد', 404);
    }

    // ── Permanent delete: item is already archived (soft-deleted) → physically remove it ──
    // The archive module's «حذف دائمی» calls DELETE again on an archived record.
    // Previously this returned 404 («درخواست یافت نشد») so permanent delete never worked.
    if (existing.deletedAt) {
      if (role !== 'ADMIN' && role !== 'MANAGER') {
        return errorResponse('شما دسترسی لازم برای حذف دائمی را ندارید', 403);
      }
      try {
        await db.customerRequirement.delete({ where: { id } });
      } catch (fkError) {
        if ((fkError as { code?: string })?.code === 'P2003') {
          return errorResponse('به دلیل وجود سوابق مرتبط، حذف دائمی این درخواست امکان‌پذیر نیست', 409);
        }
        throw fkError;
      }
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.DELETE_REQUIREMENT,
        entityType: 'Requirement',
        entityId: id,
        oldValue: JSON.stringify(serializeBigInt(existing)),
        newValue: JSON.stringify({ permanent: true }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
      return jsonResponse({ message: 'درخواست به‌صورت دائمی حذف شد', id, permanent: true });
    }

    // ── Consultant scope: can only delete own requirements ──
    if (role === 'CONSULTANT' && existing.consultantId !== userId) {
      return errorResponse('شما فقط درخواست‌های خود را می‌توانید حذف کنید', 403);
    }

    // ── M3 FIX: Soft delete — set both isActive=false AND deletedAt (consistent with Customer/Property) ──
    await db.customerRequirement.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });

    // AUDIT: use createAuditLog with userId from session
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_REQUIREMENT,
      entityType: 'Requirement',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'درخواست با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Requirement DELETE error:', error);
    return errorResponse('خطا در حذف درخواست', 500);
  }
}
