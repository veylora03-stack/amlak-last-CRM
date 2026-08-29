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
import { ERRORS } from '@/lib/errors';
import type { RentalFileStatus } from '@prisma/client';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Contract');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // AUTH: require CONTRACT_READ permission
    const authResult = await requirePermission(request, 'CONTRACT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const contract = await db.rentalContract.findUnique({
      where: { id },
      include: {
        property: {
          include: {
            region: true,
            neighborhood: true,
            rentalInfo: true,
          },
        },
        landlord: {
          include: {
            roles: true,
            source: true,
          },
        },
        tenant: {
          include: {
            roles: true,
            source: true,
          },
        },
        consultant: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        requirement: {
          include: {
            customer: { select: { fullName: true, phonePrimary: true } },
          },
        },
        followUps: {
          orderBy: { dueDate: 'desc' },
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        attachments: true,
      },
    });

    // DATA INTEGRITY FIX: Treat soft-deleted contracts as not found
    if (!contract || contract.deletedAt) {
      return errorResponse('قرارداد یافت نشد', 404);
    }

    // CONSULTANT SCOPE: can only view their own contracts
    if (role === 'CONSULTANT' && contract.consultantId !== userId) {
      return errorResponse('شما دسترسی به این قرارداد ندارید', 403);
    }

    return jsonResponse(decryptRelatedEntities(contract));
  } catch (error) {
    log.error('Contract GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات قرارداد', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // AUTH: require CONTRACT_UPDATE permission
    const authResult = await requirePermission(request, 'CONTRACT_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('وضعیت قرارداد', body.status, 'contractStatus')
      || validateEnum('روش پرداخت', body.paymentMethod, 'paymentMethod');
    if (enumErr) return enumErr;

    // Check contract exists
    const existing = await db.rentalContract.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('قرارداد یافت نشد', 404);
    }

    // ── Consultant scope: can only update own contracts ──
    if (role === 'CONSULTANT' && existing.consultantId !== userId) {
      return errorResponse('شما فقط قراردادهای خود را می‌توانید ویرایش کنید', 403);
    }

    // startDate < endDate VALIDATION
    const newStartDate = body.startDate ? new Date(body.startDate) : existing.startDate;
    const newEndDate = body.endDate ? new Date(body.endDate) : existing.endDate;
    if (newStartDate >= newEndDate) {
      return errorResponse('تاریخ شروع باید قبل از تاریخ پایان باشد', 400);
    }

    // ── M7 FIX: Validate contract status transitions ──
    const VALID_TRANSITIONS: Record<string, string[]> = {
      ACTIVE: ['NEAR_END', 'TERMINATED'],
      NEAR_END: ['EXPIRED', 'TERMINATED', 'ACTIVE'],
      EXPIRED: ['ARCHIVED', 'EXTENDED'],
      EXTENDED: ['NEAR_END', 'TERMINATED'],
      NOT_EXTENDED: ['ARCHIVED', 'DEFINITE_EVACUATION'],
      DEFINITE_EVACUATION: ['ARCHIVED'],
      TERMINATED: ['ARCHIVED'],
      ARCHIVED: [], // Terminal state — no transitions allowed
    };

    // ── Archive restore: reviving a soft-deleted contract (deletedAt: null) is
    // the one case where the ARCHIVED terminal status may be left, otherwise the
    // restore would silently no-op (deletedAt is not a normal editable field). ──
    const isRestore = body.deletedAt === null && existing.deletedAt !== null;

    if (body.status && existing.status !== body.status && !isRestore) {
      const allowedNext = VALID_TRANSITIONS[existing.status] || [];
      if (!allowedNext.includes(body.status)) {
        return errorResponse(`تغییر وضعیت از ${existing.status} به ${body.status} مجاز نیست. وضعیت‌های مجاز بعدی: ${allowedNext.length > 0 ? allowedNext.join('، ') : 'بدون تغییر ممکن'}`, 400);
      }
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    // Restore from archive: clear the soft-delete flag and bring the contract
    // back to a visible status (ARCHIVED is hidden from the default list).
    if (isRestore) {
      updateData.deletedAt = null;
      if (existing.status === 'ARCHIVED' && !body.status) {
        updateData.status = 'ACTIVE';
      }
    }
    // ── M7-style: Consultant cannot change consultantId — only ADMIN/MANAGER can ──
    const restrictedFieldsForConsultant = ['consultantId'];
    const allowedFields = [
      'propertyId', 'landlordId', 'tenantId', 'consultantId',
      'durationMonths', 'paymentMethod', 'conditions', 'description',
      'status', 'isExtended', 'replacementContractId', 'scanFile',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        // Skip restricted fields for CONSULTANT role
        if (role === 'CONSULTANT' && restrictedFieldsForConsultant.includes(field)) continue;
        updateData[field] = body[field];
      }
    }

    // Date fields
    if (body.startDate) {
      updateData.startDate = new Date(body.startDate);
    }
    if (body.endDate) {
      updateData.endDate = new Date(body.endDate);
    }
    if (body.evacuationDate) {
      updateData.evacuationDate = body.evacuationDate ? new Date(body.evacuationDate) : null;
    }
    if (body.deliveryDate) {
      updateData.deliveryDate = body.deliveryDate ? new Date(body.deliveryDate) : null;
    }

    // BigInt fields
    if (body.mortgageAmount !== undefined && body.mortgageAmount !== '') {
      updateData.mortgageAmount = BigInt(body.mortgageAmount);
    }
    if (body.rentAmount !== undefined && body.rentAmount !== '') {
      updateData.rentAmount = BigInt(body.rentAmount);
    }

    const contract = await db.rentalContract.update({
      where: { id },
      data: updateData,
    });

    // CONTRACT LIFECYCLE: when contract status changes, update property rentalInfo.fileStatus
    if (body.status && body.status !== existing.status) {
      try {
        const propertyId = body.propertyId || existing.propertyId;
        const rentalInfo = await db.rentalInfo.findUnique({
          where: { propertyId },
        });

        if (rentalInfo) {
          let newFileStatus: RentalFileStatus | null = null;

          switch (body.status) {
            case 'ACTIVE':
            case 'NEAR_END':
              // Keep fileStatus as-is (already RENTED_BY_US from creation)
              break;
            case 'EXPIRED':
              // If it was RENTED_BY_US, change to RENTED_BY_OTHERS
              if (rentalInfo.fileStatus === 'RENTED_BY_US') {
                newFileStatus = 'RENTED_BY_OTHERS';
              }
              break;
            case 'TERMINATED':
              // Property becomes available again
              newFileStatus = 'AVAILABLE';
              break;
            case 'ARCHIVED':
              // Property becomes available again
              newFileStatus = 'AVAILABLE';
              break;
            default:
              break;
          }

          if (newFileStatus) {
            await db.rentalInfo.update({
              where: { propertyId },
              data: { fileStatus: newFileStatus },
            });
          }
        }
      } catch (lifecycleError) {
        log.error('Contract lifecycle property update error (non-blocking):', lifecycleError);
      }
    }

    // Fetch complete updated contract
    const completeContract = await db.rentalContract.findUnique({
      where: { id },
      include: {
        property: true,
        landlord: true,
        tenant: true,
        consultant: { select: { id: true, name: true, email: true } },
      },
    });

    // AUDIT: use createAuditLog with userId from session
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_CONTRACT,
      entityType: 'Contract',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(decryptRelatedEntities(completeContract));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Contract PUT error:', error);
    return errorResponse(ERRORS.CONTRACT_UPDATE_ERROR, 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // AUTH: require CONTRACT_DELETE permission
    const authResult = await requirePermission(request, 'CONTRACT_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    // Only allow deleting ARCHIVED contracts
    const contract = await db.rentalContract.findUnique({ where: { id } });
    if (!contract) {
      return errorResponse('قرارداد یافت نشد', 404);
    }

    // ── Permanent delete: item is already archived (soft-deleted) → physically remove it ──
    // The archive module's «حذف دائمی» calls DELETE again on an archived record.
    // Previously this just re-stamped deletedAt (silent no-op) so permanent delete never worked.
    if (contract.deletedAt) {
      if (role !== 'ADMIN' && role !== 'MANAGER') {
        return errorResponse('شما دسترسی لازم برای حذف دائمی را ندارید', 403);
      }
      try {
        await db.rentalContract.delete({ where: { id } });
      } catch (fkError) {
        if ((fkError as { code?: string })?.code === 'P2003') {
          return errorResponse('به دلیل وجود سوابق مرتبط، حذف دائمی این قرارداد امکان‌پذیر نیست', 409);
        }
        throw fkError;
      }
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.DELETE_CONTRACT,
        entityType: 'Contract',
        entityId: id,
        oldValue: JSON.stringify(serializeBigInt(contract)),
        newValue: JSON.stringify({ permanent: true }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
      return jsonResponse({ message: 'قرارداد به‌صورت دائمی حذف شد', id, permanent: true });
    }

    // ── Consultant scope: can only delete own contracts ──
    if (role === 'CONSULTANT' && contract.consultantId !== userId) {
      return errorResponse('شما فقط قراردادهای خود را می‌توانید حذف کنید', 403);
    }

    if (contract.status !== 'ARCHIVED') {
      return errorResponse('فقط قراردادهای با وضعیت آرشیو قابل حذف هستند', 400);
    }

    // C3 FIX: Soft delete instead of hard delete — set deletedAt timestamp
    await db.rentalContract.update({ where: { id }, data: { deletedAt: new Date() } });

    // AUDIT: use createAuditLog with userId from session
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_CONTRACT,
      entityType: 'Contract',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(contract)),
      newValue: JSON.stringify({ deletedAt: new Date().toISOString() }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'قرارداد با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Contract DELETE error:', error);
    return errorResponse(ERRORS.CONTRACT_DELETE_ERROR, 500);
  }
}
