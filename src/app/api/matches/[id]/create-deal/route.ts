import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  serializeBigInt,
  createWithCode,
  JsonParseError,
  parseRequestBody,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';

const log = createLogger('MatchCreateDeal');

// ── POST /api/matches/[id]/create-deal — Create a deal from a match ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'DEAL_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check match exists
    const match = await db.propertyMatch.findUnique({
      where: { id },
      include: {
        property: {
          select: {
            id: true,
            code: true,
            title: true,
            consultantId: true,
            rentalInfo: { select: { mortgageAmount: true, rentAmount: true } },
            saleInfo: { select: { totalPrice: true } },
          },
        },
        requirement: {
          select: {
            id: true,
            code: true,
            consultantId: true,
            customerId: true,
            requirementType: true,
          },
        },
      },
    });

    if (!match) {
      return errorResponse(ERRORS.NOT_FOUND('تطبیق'), 404);
    }

    // Consultant scope: can only create deals from own matches
    if (role === 'CONSULTANT' && match.requirement?.consultantId !== userId && match.property?.consultantId !== userId) {
      return errorResponse('شما فقط تطبیق‌های مربوط به خود را می‌توانید تبدیل کنید', 403);
    }

    // Check no existing Deal for this match (optional check via property + requirement)
    const existingDeal = await db.deal.findFirst({
      where: {
        propertyId: match.propertyId,
        customerId: match.requirement?.customerId || null,
        deletedAt: null,
      },
    });
    if (existingDeal) {
      return errorResponse(ERRORS.DEAL_ALREADY_EXISTS, 409);
    }

    // Determine deal value from property info
    let dealValue = BigInt(0);
    if (match.property?.saleInfo?.totalPrice) {
      dealValue = match.property.saleInfo.totalPrice;
    } else if (match.property?.rentalInfo?.mortgageAmount) {
      dealValue = match.property.rentalInfo.mortgageAmount;
    }

    const dealTitle = body.title || `معامله — ${match.property?.code || ''}`;

    // Create deal inside transaction
    const deal = await createWithCode('D-', 'deal', async (code) => {
      return await db.$transaction(async (tx) => {
        const created = await tx.deal.create({
          data: {
            code,
            title: dealTitle,
            stage: body.stage || 'QUALIFICATION',
            value: body.value ? BigInt(body.value) : dealValue,
            probability: body.probability || 0,
            leadId: body.leadId || null,
            customerId: match.requirement?.customerId || null,
            propertyId: match.propertyId,
            assignedUserId: body.assignedUserId || match.requirement?.consultantId || userId,
            expectedCloseDate: body.expectedCloseDate ? new Date(body.expectedCloseDate) : null,
            description: body.description || `ایجاد شده از تطبیق ${id}`,
          },
        });

        // Create initial stage history
        await tx.dealStageHistory.create({
          data: {
            dealId: created.id,
            oldStage: null,
            newStage: body.stage || 'QUALIFICATION',
            note: `ایجاد شده از تطبیق ${id}`,
            changedBy: userId,
          },
        });

        return created;
      });
    });

    // Fetch complete deal with relations
    const completeDeal = await db.deal.findUnique({
      where: { id: deal.id },
      include: {
        lead: { select: { id: true, code: true, fullName: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
        assignedUser: { select: { id: true, name: true } },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.MATCH_CREATE_DEAL,
      entityType: 'Deal',
      entityId: deal.id,
      oldValue: JSON.stringify({ matchId: id }),
      newValue: JSON.stringify(serializeBigInt({ dealId: deal.id, dealCode: deal.code })),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(decryptRelatedEntities(completeDeal), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Match create-deal POST error:', error);
    return errorResponse(ERRORS.DEAL_CREATE_ERROR, 500);
  }
}
