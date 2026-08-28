import { db } from '@/lib/db';
import { PERMISSIONS, requirePermission, createAuditLog, AUDIT_ACTIONS, jsonResponse, errorResponse, JsonParseError, parseRequestBody } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Match');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ── Auth + RBAC ──
    const authResult = await requirePermission(request, 'REQUIREMENT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const match = await db.propertyMatch.findUnique({
      where: { id },
      include: {
        property: {
          select: { id: true, consultantId: true, code: true, title: true, propertyType: true, buildingArea: true,
            region: { select: { name: true } },
            neighborhood: { select: { name: true } },
            rentalInfo: { select: { fileStatus: true, mortgageAmount: true, rentAmount: true } },
            saleInfo: { select: { fileStatus: true, totalPrice: true } },
            landlord: { select: { fullName: true, phonePrimary: true } },
          },
        },
        requirement: {
          select: { id: true, consultantId: true, code: true,
            customer: { select: { fullName: true, phonePrimary: true } },
            regions: { include: { region: { select: { name: true } } } },
          },
        },
      },
    });

    if (!match) {
      return errorResponse('تطبیق یافت نشد', 404);
    }

    // ── Consultant scope: can only view matches where they own the requirement OR the property ──
    if (role === 'CONSULTANT' && match.requirement?.consultantId !== userId && match.property?.consultantId !== userId) {
      return errorResponse('شما فقط تطبیق‌های مربوط به خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(decryptRelatedEntities(match));
  } catch (error) {
    log.error('Match GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات تطبیق', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check match exists first (before auth, so we can return 404)
    const existing = await db.propertyMatch.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse('تطبیق یافت نشد', 404);
    }

    const action = body.action;

    if (!action || !['approve', 'reject', 'introduce'].includes(action)) {
      return errorResponse('عملیات نامعتبر. یکی از approve, reject, introduce را مشخص کنید', 400);
    }

    // ── Auth + RBAC: permission depends on action ──
    const permissionMap: Record<string, keyof typeof PERMISSIONS> = {
      approve: 'MATCH_APPROVE',
      reject: 'MATCH_REJECT',
      introduce: 'MATCH_INTRODUCE',
    };
    const authResult = await requirePermission(request, permissionMap[action]);
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    // ── Consultant scope: can only act on matches where they own the requirement OR the property ──
    if (role === 'CONSULTANT') {
      const matchWithRelations = await db.propertyMatch.findUnique({
        where: { id },
        select: {
          requirement: { select: { consultantId: true } },
          property: { select: { consultantId: true } },
        },
      });
      if (matchWithRelations?.requirement?.consultantId !== userId && matchWithRelations?.property?.consultantId !== userId) {
        return errorResponse('شما فقط تطبیق‌های مربوط به خود را می‌توانید تغییر دهید', 403);
      }
    }

    const updateData: Record<string, unknown> = {
      reviewedAt: new Date(),
    };

    if (action === 'approve') {
      updateData.status = 'approved';

      // Update requirement status to OPTION_PROPOSED or MATCH_FOUND
      // If this is the first approved match for this requirement, set to OPTION_PROPOSED
      // If there are already approved matches, keep as OPTION_PROPOSED (or upgrade to MATCH_FOUND if preferred)
      const otherApprovedMatches = await db.propertyMatch.count({
        where: {
          requirementId: existing.requirementId,
          status: 'approved',
          id: { not: id },
        },
      });

      // Determine the new requirement status
      const newReqStatus = otherApprovedMatches > 0 ? 'MATCH_FOUND' : 'OPTION_PROPOSED';

      // DATA INTEGRITY FIX: Wrap requirement status update + match update in a transaction
      // so that if one fails, data remains consistent
      await db.$transaction(async (tx) => {
        await tx.customerRequirement.update({
          where: { id: existing.requirementId },
          data: { status: newReqStatus },
        });

        await tx.propertyMatch.update({
          where: { id },
          data: updateData,
        });
      });

    } else if (action === 'reject') {
      updateData.status = 'rejected';
      updateData.rejectedReason = body.reason || 'بدون دلیل';

      // Create audit log for rejection with reason
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.REJECT_MATCH,
        entityType: 'PropertyMatch',
        entityId: id,
        oldValue: JSON.stringify({ status: existing.status }),
        newValue: JSON.stringify({ status: 'rejected', rejectedReason: body.reason || 'بدون دلیل' }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });

    } else if (action === 'introduce') {
      updateData.status = 'introduced';
      updateData.introducedResult = body.result || null;

      // Create a followup record for the consultant
      // Find the requirement to get consultant and customer info
      const requirement = await db.customerRequirement.findUnique({
        where: { id: existing.requirementId },
        include: { customer: { select: { id: true, fullName: true } } },
      });

      if (requirement) {
        await db.followUp.create({
          data: {
            customerId: requirement.customerId,
            type: 'property_introduction',
            description: `معرفی ملک به مشتری ${requirement.customer.fullName} — تطبیق ${id}`,
            dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Due in 24 hours
            userId: requirement.consultantId || userId,
          },
        });
      }

      // Create audit log for introduction
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.INTRODUCE_PROPERTY,
        entityType: 'PropertyMatch',
        entityId: id,
        oldValue: JSON.stringify({ status: existing.status }),
        newValue: JSON.stringify({ status: 'introduced', introducedResult: body.result || null }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
    }

    // Update the match record (skip for approve — already updated inside transaction above)
    let match;
    if (action !== 'approve') {
      match = await db.propertyMatch.update({
        where: { id },
        data: updateData,
      });
    }

    // Create audit log for approve action (reject and introduce already logged above)
    if (action === 'approve') {
      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.APPROVE_MATCH,
        entityType: 'PropertyMatch',
        entityId: id,
        oldValue: JSON.stringify({ status: existing.status }),
        newValue: JSON.stringify(updateData),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
    }

    // Fetch complete match with relations
    const completeMatch = await db.propertyMatch.findUnique({
      where: { id },
      include: {
        property: {
          include: {
            region: true,
            neighborhood: true,
            rentalInfo: true,
            saleInfo: true,
            landlord: { select: { fullName: true, phonePrimary: true } },
          },
        },
        requirement: {
          include: {
            customer: { select: { fullName: true, phonePrimary: true } },
          },
        },
      },
    });

    return jsonResponse(decryptRelatedEntities(completeMatch));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Match PATCH error:', error);
    return errorResponse('خطا در به‌روزرسانی تطبیق', 500);
  }
}
