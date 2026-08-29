import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  requirePermission,
  getUserId,
  getUserRole,
  AUDIT_ACTIONS,
  createAuditLog,
  getBooleanFilter,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  getSearchParams,
  serializeBigInt,
  generateNextCode,
  parseBigIntFilter,
  JsonParseError,
  parseRequestBody,
  validateEnum,
  validatePhone,
  validateStringLength,
  validateRange,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { encryptCustomerFields, decryptCustomerFields } from '@/lib/field-encryption';
import { isEncrypted, encryptField, hashField } from '@/lib/encryption';
const log = createLogger('Customer');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── FIX 1: Auth + permission check ──
    const authResult = await requirePermission(request, 'CUSTOMER_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // ── FIX 10: Consultant scope — only see own customers ──
    if (role === 'CONSULTANT') {
      const customerCheck = await db.customer.findUnique({
        where: { id },
        select: { createdById: true, deletedAt: true },
      });
      if (!customerCheck || customerCheck.deletedAt) {
        return errorResponse('مشتری یافت نشد', 404);
      }
      if (customerCheck.createdById !== userId) {
        return errorResponse('شما فقط مشتریان خود را می‌توانید مشاهده کنید', 403);
      }
    }

    const customer = await db.customer.findUnique({
      where: { id },
      include: {
        region: true,
        createdBy: { select: { id: true, name: true, email: true } },
        roles: true,
        tags: true,
        source: true,
        divarInfo: true,
        internalInfo: true,
        contactLogs: {
          orderBy: { date: 'desc' },
          take: 20,
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        followUps: {
          orderBy: { dueDate: 'desc' },
          take: 20,
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        requirements: {
          include: {
            regions: { include: { region: true } },
            neighborhoods: { include: { neighborhood: true } },
            requiredAmenities: true,
            consultant: { select: { id: true, name: true } },
            reviewer: { select: { id: true, name: true } },
          },
        },
        landlordContracts: {
          include: {
            property: { select: { code: true, title: true } },
            tenant: { select: { fullName: true } },
          },
        },
        tenantContracts: {
          include: {
            property: { select: { code: true, title: true } },
            landlord: { select: { fullName: true } },
          },
        },
        landlordProperties: {
          select: { id: true, code: true, title: true },
        },
        attachments: true,
      },
    });

    if (!customer || customer.deletedAt) {
      return errorResponse('مشتری یافت نشد', 404);
    }

    // Decrypt sensitive fields before sending to client
    const decryptedCustomer = decryptCustomerFields(customer);

    return jsonResponse(decryptedCustomer);
  } catch (error) {
    log.error('Customer GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات مشتری', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── FIX 1: Auth + permission check ──
    const authResult = await requirePermission(request, 'CUSTOMER_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // ── SECURITY FIX: Input validation on update (was missing) ──
    // FIX: was incorrectly validated against the customerSource enum — cooperationStatus
    // has its own valid values (COOPERATIVE/NEUTRAL/UNCOOPERATIVE/PENDING).
    const enumError = validateEnum('وضعیت همکاری', body.cooperationStatus, 'cooperationStatus');
    if (enumError) return enumError;

    const phoneError = validatePhone('شماره تلفن اصلی', body.phonePrimary);
    if (phoneError) return phoneError;

    const phoneSecondaryError = validatePhone('شماره تلفن ثانویه', body.phoneSecondary);
    if (phoneSecondaryError) return phoneSecondaryError;

    const nameError = validateStringLength('نام', body.firstName, 100);
    if (nameError) return nameError;

    const lastNameError = validateStringLength('نام خانوادگی', body.lastName, 100);
    if (lastNameError) return lastNameError;

    const descError = validateStringLength('توضیحات', body.description, 2000);
    if (descError) return descError;

    const importanceError = validateRange('اهمیت', body.importance, 0, 5);
    if (importanceError) return importanceError;

    // Check customer exists
    const existing = await db.customer.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('مشتری یافت نشد', 404);
    }

    // ── H7 FIX: Deleted customers can only be restored by ADMIN/MANAGER ──
    // If customer is deleted and the request is NOT a restore operation, block it
    const isRestoreRequest = (role === 'ADMIN' || role === 'MANAGER') && (body.deletedAt === null || body.deletedAt === '');
    if (existing.deletedAt && !isRestoreRequest) {
      return errorResponse('مشتری یافت نشد', 404);
    }

    // ── FIX 10: Consultant scope — can only update own customers ──
    if (role === 'CONSULTANT' && existing.createdById !== userId) {
      return errorResponse('شما فقط مشتریان خود را می‌توانید ویرایش کنید', 403);
    }

    // ── FIX 7: Duplicate phone check on update (using phoneHash, not raw comparison) ──
    // C3 FIX: phonePrimary is encrypted in DB — must compare via phoneHash, not raw value
    if (body.phonePrimary && typeof body.phonePrimary === 'string' && !isEncrypted(body.phonePrimary)) {
      const normalized = body.phonePrimary.replace(/\D/g, '');
      const phoneHash = hashField(normalized);
      const phoneExists = await db.customer.findFirst({
        where: {
          phoneHash,
          deletedAt: null,
          id: { not: id },
        },
      });
      if (phoneExists) {
        // ── L1 FIX: Only return ID and code, not full PII ──
        return jsonResponse({
          warning: true,
          message: 'شماره تلفن تکراری',
          existingCustomerId: phoneExists.id,
          existingCustomerCode: phoneExists.code,
        }, 409);
      }
    }

    // Build update data
    const updateData: Record<string, unknown> = {};

    // ── FIX 11: allowedFields — isActive for all, deletedAt for ADMIN/MANAGER only (restore) ──
    const allowedFields = [
      'firstName', 'lastName', 'fullName', 'phonePrimary', 'phoneSecondary',
      'phoneFixed', 'nationalId', 'address', 'regionId', 'birthDate',
      'gender', 'description', 'isActive', 'importance', 'cooperationStatus',
      'lastContactDate', 'nextFollowUpDate',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // ── Encrypt sensitive phone fields before saving ──
    if (updateData.phonePrimary && typeof updateData.phonePrimary === 'string') {
      if (!isEncrypted(updateData.phonePrimary as string)) {
        const normalized = (updateData.phonePrimary as string).replace(/\D/g, '');
        if (normalized) {
          updateData.phoneHash = hashField(normalized);
        }
        updateData.phonePrimary = encryptField(updateData.phonePrimary as string);
      }
    }
    if (updateData.phoneSecondary && typeof updateData.phoneSecondary === 'string') {
      if (!isEncrypted(updateData.phoneSecondary as string)) {
        updateData.phoneSecondary = encryptField(updateData.phoneSecondary as string);
      }
    }

    // C7 FIX: Encrypt nationalId before saving (PII must be encrypted at rest)
    if (updateData.nationalId && typeof updateData.nationalId === 'string') {
      if (!isEncrypted(updateData.nationalId)) {
        updateData.nationalIdHash = hashField(updateData.nationalId);
        updateData.nationalId = encryptField(updateData.nationalId);
      }
    }

    // ── H7 FIX: Allow ADMIN/MANAGER to restore deleted customers by clearing deletedAt ──
    // This separates deletion (archival) from active/inactive business status
    // A restored customer should also set isActive=true to reactivate
    if (role === 'ADMIN' || role === 'MANAGER') {
      if (body.deletedAt === null || body.deletedAt === '') {
        updateData.deletedAt = null;
        // Auto-reactivate when restoring from archive
        if (body.isActive === undefined) {
          updateData.isActive = true;
        }
      }
    }

    // Handle date fields
    if (body.nextFollowUpDate) {
      updateData.nextFollowUpDate = new Date(body.nextFollowUpDate);
    }
    if (body.lastContactDate) {
      updateData.lastContactDate = new Date(body.lastContactDate);
    }

    // Auto-generate fullName if firstName/lastName changed
    if (body.firstName || body.lastName) {
      updateData.fullName = `${body.firstName || existing.firstName} ${body.lastName || existing.lastName}`.trim();
    }

    const customer = await db.customer.update({
      where: { id },
      data: updateData,
    });

    // ── FIX 6: Use createMany instead of loop for roles ──
    if (body.roles && Array.isArray(body.roles)) {
      await db.customerRole.deleteMany({ where: { customerId: id } });
      if (body.roles.length > 0) {
        await db.customerRole.createMany({
          data: body.roles.map((roleItem: string) => ({
            customerId: id,
            role: roleItem,
          })),
        });
      }
    }

    // ── FIX 6: Use createMany instead of loop for tags ──
    if (body.tags && Array.isArray(body.tags)) {
      await db.customerTag.deleteMany({ where: { customerId: id } });
      if (body.tags.length > 0) {
        await db.customerTag.createMany({
          data: body.tags.map((tagItem: string) => ({
            customerId: id,
            tag: tagItem,
          })),
        });
      }
    }

    // Update source if provided
    if (body.source) {
      const existingSource = await db.customerSourceRecord.findUnique({
        where: { customerId: id },
      });
      if (existingSource) {
        await db.customerSourceRecord.update({
          where: { customerId: id },
          data: { source: body.source },
        });
      } else {
        await db.customerSourceRecord.create({
          data: { customerId: id, source: body.source },
        });
      }
    }

    // Update divar info if provided
    // ── SECURITY FIX: Whitelist allowed fields for divarInfo (prevent mass assignment) ──
    if (body.divarInfo && typeof body.divarInfo === 'object') {
      const divarAllowedFields = [
        'divarId', 'divarTitle', 'divarCategory', 'divarSubCategory',
        'divarPrice', 'divarArea', 'divarRooms', 'divarFloor',
        'divarDistrict', 'divarAddress', 'divarDescription',
        'divarImageUrl', 'divarUrl', 'divarPostedAt', 'divarExpiredAt',
        'divarContactPhone', 'divarContactName',
      ];
      const safeDivarData: Record<string, unknown> = {};
      for (const field of divarAllowedFields) {
        if (body.divarInfo[field] !== undefined) {
          safeDivarData[field] = body.divarInfo[field];
        }
      }
      if (Object.keys(safeDivarData).length > 0) {
        const existingDivar = await db.divarCustomerInfo.findUnique({
          where: { customerId: id },
        });
        if (existingDivar) {
          await db.divarCustomerInfo.update({
            where: { customerId: id },
            data: safeDivarData,
          });
        } else {
          await db.divarCustomerInfo.create({
            data: { customerId: id, ...safeDivarData },
          });
        }
      }
    }

    // Update internal info if provided
    // ── SECURITY FIX: Whitelist allowed fields for internalInfo (prevent mass assignment) ──
    if (body.internalInfo && typeof body.internalInfo === 'object') {
      const internalAllowedFields = [
        'internalNotes', 'internalRating', 'internalStatus',
        'internalCategory', 'internalPriority',
      ];
      const safeInternalData: Record<string, unknown> = {};
      for (const field of internalAllowedFields) {
        if (body.internalInfo[field] !== undefined) {
          safeInternalData[field] = body.internalInfo[field];
        }
      }
      if (Object.keys(safeInternalData).length > 0) {
        const existingInternal = await db.internalCustomerInfo.findUnique({
          where: { customerId: id },
        });
        if (existingInternal) {
          await db.internalCustomerInfo.update({
            where: { customerId: id },
            data: safeInternalData,
          });
        } else {
          await db.internalCustomerInfo.create({
            data: { customerId: id, ...safeInternalData },
          });
        }
      }
    }

    // Fetch complete updated customer with ALL relations (same as GET)
    const completeCustomer = await db.customer.findUnique({
      where: { id },
      include: {
        region: true,
        createdBy: { select: { id: true, name: true, email: true } },
        roles: true,
        tags: true,
        source: true,
        divarInfo: true,
        internalInfo: true,
        contactLogs: {
          orderBy: { date: 'desc' },
          take: 20,
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        followUps: {
          orderBy: { dueDate: 'desc' },
          take: 20,
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        requirements: {
          include: {
            regions: { include: { region: true } },
            neighborhoods: { include: { neighborhood: true } },
            requiredAmenities: true,
            consultant: { select: { id: true, name: true } },
            reviewer: { select: { id: true, name: true } },
          },
        },
        landlordContracts: {
          include: {
            property: { select: { code: true, title: true } },
            tenant: { select: { fullName: true } },
          },
        },
        tenantContracts: {
          include: {
            property: { select: { code: true, title: true } },
            landlord: { select: { fullName: true } },
          },
        },
        landlordProperties: {
          select: { id: true, code: true, title: true },
        },
        attachments: true,
      },
    });

    // ── FIX 2: Use createAuditLog with AUDIT_ACTIONS ──
    // ── FIX 3: Use userId from session for audit log ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_CUSTOMER,
      entityType: 'Customer',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Decrypt sensitive fields before sending to client
    const decryptedCompleteCustomer = decryptCustomerFields(completeCustomer);

    return jsonResponse(decryptedCompleteCustomer);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Customer PUT error:', error);
    return errorResponse(ERRORS.CUSTOMER_UPDATE_ERROR, 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── FIX 1: Auth + permission check ──
    const authResult = await requirePermission(request, 'CUSTOMER_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // Check existence BEFORE doing soft-delete
    const existing = await db.customer.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('مشتری یافت نشد', 404);
    }

    // ── Permanent delete: item is already archived (soft-deleted) → physically remove it ──
    // The archive module's «حذف دائمی» calls DELETE again on an archived record.
    // Previously this returned 404 («مشتری یافت نشد») so permanent delete never worked.
    if (existing.deletedAt) {
      if (role !== 'ADMIN' && role !== 'MANAGER') {
        return errorResponse('شما دسترسی لازم برای حذف دائمی را ندارید', 403);
      }
      try {
        await db.customer.delete({ where: { id } });
      } catch (fkError) {
        if ((fkError as { code?: string })?.code === 'P2003') {
          return errorResponse('به دلیل وجود سوابق مرتبط، حذف دائمی این مشتری امکان‌پذیر نیست', 409);
        }
        throw fkError;
      }
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.DELETE_CUSTOMER,
        entityType: 'Customer',
        entityId: id,
        oldValue: JSON.stringify(serializeBigInt(existing)),
        newValue: JSON.stringify({ permanent: true }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
      return jsonResponse({ message: 'مشتری به‌صورت دائمی حذف شد', id, permanent: true });
    }

    // ── FIX 10: Consultant scope — can only delete own customers ──
    if (role === 'CONSULTANT' && existing.createdById !== userId) {
      return errorResponse('شما فقط مشتریان خود را می‌توانید حذف کنید', 403);
    }

    // Soft delete
    await db.customer.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    // ── FIX 2: Use createAuditLog with AUDIT_ACTIONS ──
    // ── FIX 3: Use userId from session for audit log ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_CUSTOMER,
      entityType: 'Customer',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'مشتری با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Customer DELETE error:', error);
    return errorResponse(ERRORS.CUSTOMER_DELETE_ERROR, 500);
  }
}
