import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  getSearchParams,
  serializeBigInt,
  createWithCode,
  parseBigIntFilter,
  JsonParseError,
  parseRequestBody,
  validateEnum,
  validateStringLength,
  validateRange,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { executeAutomation } from '@/lib/automation-engine';
import { decryptRelatedEntities } from '@/lib/field-encryption';

const log = createLogger('Deals');

// ── GET /api/deals — List deals with pagination and filters ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'DEAL_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // Build filter conditions
    const where: Record<string, unknown> = {};

    // Default: exclude soft-deleted
    where.deletedAt = null;

    // Consultant/Viewer scope — only see own deals (assigned to them)
    if (role === 'CONSULTANT' || role === 'VIEWER') {
      where.assignedUserId = userId;
    }

    // Stage filter
    const stage = params.get('stage');
    if (stage) where.stage = stage;

    // Lead filter
    const leadId = params.get('leadId');
    if (leadId) where.leadId = leadId;

    // Customer filter
    const customerId = params.get('customerId');
    if (customerId) where.customerId = customerId;

    // Property filter
    const propertyId = params.get('propertyId');
    if (propertyId) where.propertyId = propertyId;

    // Assigned user filter
    const assignedUserId = params.get('assignedUserId');
    if (assignedUserId) where.assignedUserId = assignedUserId;

    // Search
    const search = params.get('search');
    if (search) {
      const searchConditions: Record<string, unknown>[] = [
        { title: { contains: search } },
        { code: { contains: search } },
      ];
      if (where.OR) {
        const existingOr = where.OR;
        delete where.OR;
        where.AND = [
          { OR: existingOr },
          { OR: searchConditions },
        ];
      } else {
        where.OR = searchConditions;
      }
    }

    // IsDeleted filter
    const isDeleted = params.get('isDeleted');
    if (isDeleted === 'true') {
      delete where.deletedAt;
      where.deletedAt = { not: null };
    }

    const [deals, total] = await Promise.all([
      db.deal.findMany({
        where,
        skip,
        take,
        include: {
          lead: { select: { id: true, code: true, fullName: true } },
          customer: { select: { id: true, fullName: true, code: true } },
          property: { select: { id: true, code: true, title: true } },
          assignedUser: { select: { id: true, name: true } },
        },
        orderBy: getOrderBy(request),
      }),
      db.deal.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(decryptRelatedEntities(deals), total, page, pageSize));
  } catch (error) {
    log.error('Deals GET error:', error);
    return errorResponse(ERRORS.DEAL_GET_ERROR, 500);
  }
}

// ── POST /api/deals — Create a new deal ──
export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'DEAL_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── Required field validation ──
    if (!body.title || typeof body.title !== 'string' || body.title.trim() === '') {
      return errorResponse('عنوان معامله (title) الزامی است', 400);
    }

    // ── Enum validation ──
    const enumErr = validateEnum('مرحله معامله', body.stage, 'dealStage');
    if (enumErr) return enumErr;

    // ── String length validation ──
    const strErr =
      validateStringLength('عنوان', body.title, 200) ||
      validateStringLength('توضیحات', body.description, 2000);
    if (strErr) return strErr;

    // ── Range validation ──
    const rangeErr = validateRange('احتمال', body.probability, 0, 100);
    if (rangeErr) return rangeErr;

    // Create with auto-generated code D-XXXXX
    const deal = await createWithCode('D-', 'deal', async (code) => {
      return await db.$transaction(async (tx) => {
        const created = await tx.deal.create({
          data: {
            code,
            title: body.title,
            stage: body.stage || 'QUALIFICATION',
            value: body.value ? BigInt(body.value) : BigInt(0),
            probability: body.probability || 0,
            leadId: body.leadId || null,
            customerId: body.customerId || null,
            propertyId: body.propertyId || null,
            assignedUserId: body.assignedUserId || userId,
            expectedCloseDate: body.expectedCloseDate ? new Date(body.expectedCloseDate) : null,
            description: body.description || null,
          },
        });

        // Create initial stage history
        await tx.dealStageHistory.create({
          data: {
            dealId: created.id,
            oldStage: null,
            newStage: body.stage || 'QUALIFICATION',
            note: 'معامله ایجاد شد',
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
        assignedUser: { select: { id: true, name: true, email: true } },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_DEAL,
      entityType: 'Deal',
      entityId: deal.id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Trigger automation (non-blocking)
    executeAutomation('DEAL_STAGE_CHANGED', {
      dealId: deal.id,
      newStage: body.stage || 'QUALIFICATION',
      userId,
    }).catch(() => {});

    return jsonResponse(decryptRelatedEntities(completeDeal), 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Deals POST error:', error);
    return errorResponse(ERRORS.DEAL_CREATE_ERROR, 500);
  }
}
