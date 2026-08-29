import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, jsonResponse, errorResponse, JsonParseError, parseRequestBody, validateEnum, serializeBigInt, toDateOrNull } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { encryptPropertyFields, decryptPropertyFields, decryptRelatedEntities } from '@/lib/field-encryption';
import { isEncrypted, encryptField } from '@/lib/encryption';
import { sanitizeCustomFieldValue, type CustomPropertyField } from '@/lib/custom-fields';
const log = createLogger('Property');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── AUTH ──
    const authResult = await requirePermission(request, 'PROPERTY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const property = await db.property.findUnique({
      where: { id },
      include: {
        region: true,
        neighborhood: true,
        landlord: {
          include: {
            roles: true,
            source: true,
          },
        },
        consultant: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        rentalInfo: true,
        saleInfo: true,
        statusHistory: { orderBy: { changedAt: 'desc' } },
        attachments: true,
        matches: {
          include: {
            requirement: {
              include: {
                customer: { select: { fullName: true, phonePrimary: true } },
              },
            },
          },
        },
      },
    });

    if (!property || property.deletedAt) {
      return errorResponse('ملک یافت نشد', 404);
    }

    // ── H1 FIX: Consultant scope — can only view own properties ──
    if (role === 'CONSULTANT' && property.consultantId !== userId) {
      return errorResponse('شما فقط املاک خود را می‌توانید مشاهده کنید', 403);
    }

    // Decrypt sensitive fields before sending to client
    const decryptedProperty = decryptPropertyFields(property);

    return jsonResponse(decryptRelatedEntities(decryptedProperty));
  } catch (error) {
    log.error('Property GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات ملک', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── AUTH ──
    const authResult = await requirePermission(request, 'PROPERTY_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('نوع ملک', body.propertyType, 'propertyType')
      || validateEnum('نوع آگهی', body.listingType, 'listingType')
      || validateEnum('جهت', body.direction, 'direction')
      || validateEnum('وضعیت سکونت', body.occupancyStatus, 'occupancyStatus')
      || validateEnum('نوع انتقال اجاره', body.rentalInfo?.transferType, 'rentalTransferType')
      || validateEnum('وضعیت فایل اجاره', body.rentalInfo?.fileStatus, 'rentalFileStatus')
      || validateEnum('وضعیت فایل فروش', body.saleInfo?.fileStatus, 'saleFileStatus')
      || validateEnum('نوع سند', body.saleInfo?.deedType, 'deedType');
    if (enumErr) return enumErr;

    // Check property exists (include rentalInfo/saleInfo for status comparison)
    const existing = await db.property.findUnique({
      where: { id },
      include: { rentalInfo: true, saleInfo: true },
    });
    if (!existing) {
      return errorResponse('ملک یافت نشد', 404);
    }

    // ── RESTORE FIX: Soft-deleted properties can only be touched by a restore
    // request (the archive module sends { deletedAt: null }). Matches the
    // customers route (H7 pattern); ADMIN/MANAGER only. ──
    const isRestoreRequest = (role === 'ADMIN' || role === 'MANAGER') && (body.deletedAt === null || body.deletedAt === '');
    if (existing.deletedAt && !isRestoreRequest) {
      return errorResponse('ملک یافت نشد', 404);
    }

    // ── H1 FIX: Consultant scope — can only update own properties ──
    if (role === 'CONSULTANT' && existing.consultantId !== userId) {
      return errorResponse('شما فقط املاک خود را می‌توانید ویرایش کنید', 403);
    }

    // ── M7 FIX: Consultant cannot change consultantId — only ADMIN/MANAGER can ──
    const restrictedFieldsForConsultant = ['consultantId', 'isActive'];
    const allowedFields = [
      'title', 'propertyType', 'listingType', 'regionId', 'neighborhoodId',
      'address', 'direction', 'yearBuilt', 'buildingFacade', 'buildingArea',
      'landArea', 'receptionArea', 'bedrooms', 'floor', 'totalFloors',
      'unitsPerFloor', 'unitNumber', 'passageWidth', 'passageWidthMeters', 'landDimensions',
      'hasBasement', 'occupancyStatus', 'maxOccupants', 'hasParking',
      'parkingCount', 'hasElevator', 'hasStorage', 'storageCount', 'storageArea', 'hasBalcony',
      'balconyArea', 'hasPhone', 'utilities', 'dishwasherPlace', 'heatingType',
      'coolingType', 'bathroomType', 'hasIranianToilet', 'hasWesternToilet',
      'kitchenType', 'hasCabinet', 'hasFaucets', 'floorType', 'hasCurtain',
      'hasWallpaper', 'hasWallCloset', 'hasVideoIntercom', 'isRenovated',
      'otherFeatures', 'internalNotes', 'publicDescription', 'landlordId',
      'source', 'divarLink', 'consultantId', 'isActive',
      // ── Custom manual entries (JSON strings) ──
      'customAmenities', 'amenityNotes', 'customSpecs', 'customFeatures',
      'customFinancials', 'customRestrictions',
    ];

    // ── H1 FIX: Declare updateData before use ──
    const updateData: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        // Skip restricted fields for CONSULTANT role
        if (role === 'CONSULTANT' && restrictedFieldsForConsultant.includes(field)) continue;
        updateData[field] = body[field];
      }
    }

    // ── Custom manual entries: sanitize + store as validated JSON strings (or null) ──
    for (const field of ['customAmenities', 'amenityNotes', 'customSpecs', 'customFeatures', 'customFinancials', 'customRestrictions'] as CustomPropertyField[]) {
      if (field in updateData) {
        updateData[field] = sanitizeCustomFieldValue(field, updateData[field]);
      }
    }

    // ── RESTORE FIX: clearing deletedAt brings the property back into the list ──
    if (isRestoreRequest) {
      updateData.deletedAt = null;
      updateData.isActive = true;
    }

    // ── Encrypt sensitive internalNotes field before saving ──
    if (updateData.internalNotes && typeof updateData.internalNotes === 'string') {
      if (!isEncrypted(updateData.internalNotes as string)) {
        updateData.internalNotes = encryptField(updateData.internalNotes as string);
      }
    }

    // DATA INTEGRITY FIX: Wrap all write operations in a transaction so they succeed or fail atomically
    await db.$transaction(async (tx) => {
      await tx.property.update({
        where: { id },
        data: updateData,
      });

      // ── DOUBLE-READ FIX ──
      // Use existing.rentalInfo/saleInfo already fetched above — no redundant second reads
      // ── changedBy FROM SESSION ──
      if (body.rentalInfo?.fileStatus && existing.rentalInfo?.fileStatus !== body.rentalInfo.fileStatus) {
        await tx.propertyStatusHistory.create({
          data: {
            propertyId: id,
            oldStatus: existing.rentalInfo?.fileStatus || 'UNKNOWN',
            newStatus: body.rentalInfo.fileStatus,
            changedBy: userId,
            note: 'تغییر وضعیت فایل اجاره',
          },
        });
      }

      if (body.saleInfo?.fileStatus && existing.saleInfo?.fileStatus !== body.saleInfo.fileStatus) {
        await tx.propertyStatusHistory.create({
          data: {
            propertyId: id,
            oldStatus: existing.saleInfo?.fileStatus || 'UNKNOWN',
            newStatus: body.saleInfo.fileStatus,
            changedBy: userId,
            note: 'تغییر وضعیت فایل فروش',
          },
        });
      }

      // ── UPSERT pattern for rental info ──
      if (body.rentalInfo) {
        const rentalInfo = body.rentalInfo;
        const rentalUpdateData: Record<string, unknown> = {};
        const rentalFields = [
          'transferType', 'convertible', 'paymentConditions', 'paymentMethod',
          'onlyFamily', 'singlesAllowed', 'petAllowed', 'businessRestriction',
          'landlordConditions', 'fileStatus', 'evacuationDate',
        ];

        for (const field of rentalFields) {
          if (rentalInfo[field] !== undefined) {
            // Date fields must be coerced to Date/null — raw strings would crash Prisma
            rentalUpdateData[field] = field === 'evacuationDate' ? toDateOrNull(rentalInfo[field]) : rentalInfo[field];
          }
        }

        // BigInt fields
        if (rentalInfo.mortgageAmount !== undefined) {
          rentalUpdateData.mortgageAmount = BigInt(rentalInfo.mortgageAmount);
        }
        if (rentalInfo.rentAmount !== undefined) {
          rentalUpdateData.rentAmount = BigInt(rentalInfo.rentAmount);
        }
        if (rentalInfo.minMortgage !== undefined) {
          rentalUpdateData.minMortgage = rentalInfo.minMortgage ? BigInt(rentalInfo.minMortgage) : null;
        }
        if (rentalInfo.maxRent !== undefined) {
          rentalUpdateData.maxRent = rentalInfo.maxRent ? BigInt(rentalInfo.maxRent) : null;
        }

        if (Object.keys(rentalUpdateData).length > 0) {
          await tx.rentalInfo.upsert({
            where: { propertyId: id },
            update: { ...rentalUpdateData },
            create: { propertyId: id, ...rentalUpdateData },
          });
        }
      }

      // ── UPSERT pattern for sale info ──
      if (body.saleInfo) {
        const saleInfo = body.saleInfo;
        const saleUpdateData: Record<string, unknown> = {};
        const saleFields = [
          'manualPricePerSqm', 'hasLoan', 'exchangeable', 'exchangeConditions',
          'deedType', 'evacuationDate', 'occupancyStatus', 'fileStatus',
        ];

        for (const field of saleFields) {
          if (saleInfo[field] !== undefined) {
            // evacuationDate arrives as ISO string from the Jalali picker — coerce to Date/null
            saleUpdateData[field] = field === 'evacuationDate' ? toDateOrNull(saleInfo[field]) : saleInfo[field];
          }
        }

        // BigInt fields
        if (saleInfo.totalPrice !== undefined) {
          saleUpdateData.totalPrice = BigInt(saleInfo.totalPrice);
        }
        if (saleInfo.pricePerSqm !== undefined) {
          saleUpdateData.pricePerSqm = BigInt(saleInfo.pricePerSqm);
        }
        if (saleInfo.loanAmount !== undefined) {
          saleUpdateData.loanAmount = saleInfo.loanAmount ? BigInt(saleInfo.loanAmount) : null;
        }

        if (Object.keys(saleUpdateData).length > 0) {
          await tx.saleInfo.upsert({
            where: { propertyId: id },
            update: { ...saleUpdateData },
            create: { propertyId: id, ...saleUpdateData },
          });
        }
      }
    });

    // ── AUDIT (using createAuditLog + AUDIT_ACTIONS) ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_PROPERTY,
      entityType: 'Property',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Fetch the complete updated property with full relations
    const completeProperty = await db.property.findUnique({
      where: { id },
      include: {
        region: true,
        neighborhood: true,
        landlord: true,
        consultant: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true } },
        rentalInfo: true,
        saleInfo: true,
        statusHistory: { orderBy: { changedAt: 'desc' } },
        attachments: true,
        matches: {
          include: {
            requirement: {
              include: {
                customer: { select: { fullName: true, phonePrimary: true } },
              },
            },
          },
        },
      },
    });

    // Decrypt sensitive fields before sending to client
    const decryptedCompleteProperty = decryptPropertyFields(completeProperty);

    return jsonResponse(decryptRelatedEntities(decryptedCompleteProperty));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Property PUT error:', error);
    return errorResponse(ERRORS.PROPERTY_UPDATE_ERROR, 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── AUTH ──
    const authResult = await requirePermission(request, 'PROPERTY_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // Check existence BEFORE doing soft-delete
    const existing = await db.property.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('ملک یافت نشد', 404);
    }

    // ── Permanent delete: item is already archived (soft-deleted) → physically remove it ──
    // The archive module's «حذف دائمی» calls DELETE again on an archived record.
    // Previously this returned 404 («ملک یافت نشد») so permanent delete never worked.
    if (existing.deletedAt) {
      if (role !== 'ADMIN' && role !== 'MANAGER') {
        return errorResponse('شما دسترسی لازم برای حذف دائمی را ندارید', 403);
      }
      try {
        await db.property.delete({ where: { id } });
      } catch (fkError) {
        if ((fkError as { code?: string })?.code === 'P2003') {
          return errorResponse('به دلیل وجود سوابق مرتبط، حذف دائمی این ملک امکان‌پذیر نیست', 409);
        }
        throw fkError;
      }
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.DELETE_PROPERTY,
        entityType: 'Property',
        entityId: id,
        oldValue: JSON.stringify(existing),
        newValue: JSON.stringify({ permanent: true }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
      return jsonResponse({ message: 'ملک به‌صورت دائمی حذف شد', id, permanent: true });
    }

    // ── Consultant scope: can only delete own properties ──
    if (role === 'CONSULTANT' && existing.consultantId !== userId) {
      return errorResponse('شما فقط املاک خود را می‌توانید حذف کنید', 403);
    }

    // Soft delete
    await db.property.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    // ── AUDIT (using createAuditLog + AUDIT_ACTIONS, userId from session) ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_PROPERTY,
      entityType: 'Property',
      entityId: id,
      oldValue: JSON.stringify(existing),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'ملک با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Property DELETE error:', error);
    return errorResponse(ERRORS.PROPERTY_DELETE_ERROR, 500);
  }
}
