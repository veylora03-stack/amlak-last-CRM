import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  getBooleanFilter,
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
  validatePhone,
  validateStringLength,
  validateRange,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { prepareLeadsForResponse, encryptLeadFields, normalizePhone } from '@/lib/lead-encryption';
import { hashField } from '@/lib/encryption';
import { executeAutomation } from '@/lib/automation-engine';

const log = createLogger('Leads');

// ── GET /api/leads — List leads with pagination, search, filters ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'LEAD_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const isDeleted = getBooleanFilter(params, 'isDeleted');

    // Build filter conditions
    const where: Record<string, unknown> = {};

    // Soft-delete filter
    if (isDeleted === true) {
      where.deletedAt = { not: null };
    } else {
      where.deletedAt = null;
    }

    // Consultant/Viewer scope — only see own leads (assigned to them)
    if (role === 'CONSULTANT' || role === 'VIEWER') {
      where.assignedUserId = userId;
    }

    // Status filter
    const status = params.get('status');
    if (status) where.status = status;

    // Source filter
    const source = params.get('source');
    if (source) where.source = source;

    // Assigned user filter
    const assignedUserId = params.get('assignedUserId');
    if (assignedUserId) where.assignedUserId = assignedUserId;

    // Region filter
    const regionId = params.get('regionId');
    if (regionId) where.regionId = regionId;

    // Score range filters
    const minScore = safeParseInt(params.get('minScore'));
    if (minScore !== undefined) {
      where.score = { ...(where.score as object || {}), gte: minScore };
    }
    const maxScore = safeParseInt(params.get('maxScore'));
    if (maxScore !== undefined) {
      where.score = { ...(where.score as object || {}), lte: maxScore };
    }

    // Search — by name, code, or phone (via phoneHash)
    const search = params.get('search');
    const searchBy = params.get('searchBy') || 'all';
    if (search) {
      if (searchBy === 'phone') {
        // Phone search uses phoneHash
        const normalizedPhone = normalizePhone(search);
        if (normalizedPhone) {
          where.phoneHash = hashField(normalizedPhone);
        }
      } else if (searchBy === 'code') {
        where.code = { contains: search };
      } else if (searchBy === 'name') {
        const nameConditions = [
          { fullName: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
        ];
        // Merge with existing OR (CONSULTANT scope)
        if (where.OR) {
          const existingOr = where.OR;
          delete where.OR;
          where.AND = [
            { OR: existingOr },
            { OR: nameConditions },
          ];
        } else {
          where.OR = nameConditions;
        }
      } else {
        // 'all' — search across name, code, email
        const allConditions: Record<string, unknown>[] = [
          { fullName: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { code: { contains: search } },
          { email: { contains: search } },
        ];
        // Also try phoneHash
        const normalizedPhone = normalizePhone(search);
        if (normalizedPhone) {
          allConditions.push({ phoneHash: hashField(normalizedPhone) });
        }
        if (where.OR) {
          const existingOr = where.OR;
          delete where.OR;
          where.AND = [
            { OR: existingOr },
            { OR: allConditions },
          ];
        } else {
          where.OR = allConditions;
        }
      }
    }

    // Tag filter
    const tag = params.get('tag');
    if (tag) {
      where.tags = { some: { tag } };
    }

    const [leads, total] = await Promise.all([
      db.lead.findMany({
        where,
        skip,
        take,
        include: {
          region: { select: { id: true, name: true } },
          assignedUser: { select: { id: true, name: true } },
          customer: { select: { id: true, fullName: true, code: true } },
          tags: true,
        },
        orderBy: getOrderBy(request),
      }),
      db.lead.count({ where }),
    ]);

    // Decrypt phone fields + remove hash fields before sending
    const preparedLeads = prepareLeadsForResponse(leads);

    return jsonResponse(paginatedResponse(preparedLeads, total, page, pageSize));
  } catch (error) {
    log.error('Leads GET error:', error);
    return errorResponse(ERRORS.LEAD_GET_ERROR, 500);
  }
}

// ── POST /api/leads — Create a new lead ──
export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'LEAD_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── Required field validation ──
    if (!body.firstName || typeof body.firstName !== 'string' || body.firstName.trim() === '') {
      return errorResponse('نام (firstName) الزامی است', 400);
    }
    if (!body.lastName || typeof body.lastName !== 'string' || body.lastName.trim() === '') {
      return errorResponse('نام خانوادگی (lastName) الزامی است', 400);
    }
    if (!body.phonePrimary || typeof body.phonePrimary !== 'string' || body.phonePrimary.trim() === '') {
      return errorResponse('شماره تلفن اصلی (phonePrimary) الزامی است', 400);
    }

    // ── Enum validation ──
    const enumErr =
      validateEnum('وضعیت سرنخ', body.status, 'leadStatus') ||
      validateEnum('منبع سرنخ', body.source, 'leadSource');
    if (enumErr) return enumErr;

    // ── Phone validation ──
    const phoneErr = validatePhone('تلفن اصلی', body.phonePrimary);
    if (phoneErr) return phoneErr;
    if (body.phoneSecondary) {
      const phoneErr2 = validatePhone('تلفن دوم', body.phoneSecondary);
      if (phoneErr2) return phoneErr2;
    }

    // ── String length validation ──
    const strErr =
      validateStringLength('نام', body.firstName, 50) ||
      validateStringLength('نام خانوادگی', body.lastName, 50) ||
      validateStringLength('ایمیل', body.email, 100) ||
      validateStringLength('شرکت', body.company, 100) ||
      validateStringLength('عنوان شغلی', body.title, 100) ||
      validateStringLength('توضیحات', body.description, 2000);
    if (strErr) return strErr;

    // ── Range validation ──
    const rangeErr = validateRange('امتیاز', body.score, 0, 100);
    if (rangeErr) return rangeErr;

    // ── Duplicate phone check via phoneHash ──
    const normalizedPhone = normalizePhone(body.phonePrimary);
    if (normalizedPhone) {
      const phoneHash = hashField(normalizedPhone);
      const existing = await db.lead.findFirst({
        where: { phoneHash, deletedAt: null },
      });
      if (existing) {
        return jsonResponse({
          warning: true,
          message: ERRORS.LEAD_DUPLICATE_PHONE,
          existingLeadId: existing.id,
          existingLeadCode: existing.code,
        }, 409);
      }
    }

    // Encrypt phone fields + generate phoneHash BEFORE encryption
    const encrypted = encryptLeadFields(body);
    const fullName = `${body.firstName || ''} ${body.lastName || ''}`.trim();

    // Create with auto-generated code L-XXXXX
    const lead = await createWithCode('L-', 'lead', async (code) => {
      return await db.$transaction(async (tx) => {
        const created = await tx.lead.create({
          data: {
            code,
            firstName: body.firstName,
            lastName: body.lastName,
            fullName: fullName || code,
            phonePrimary: encrypted.phonePrimary || '',
            phoneSecondary: encrypted.phoneSecondary || null,
            phoneHash: encrypted.phoneHash || null,
            email: body.email || null,
            company: body.company || null,
            title: body.title || null,
            source: body.source || 'DIRECT_CALL',
            status: body.status || 'NEW',
            score: body.score || 0,
            // ── FIX: guard against non-integer input — BigInt('abc') throws (500) ──
            estimatedValue: body.estimatedValue && /^\d+$/.test(String(body.estimatedValue)) ? BigInt(body.estimatedValue) : null,
            description: body.description || null,
            regionId: body.regionId || null,
            assignedUserId: body.assignedUserId || userId,
          },
        });

        // Create tags
        if (body.tags && Array.isArray(body.tags) && body.tags.length > 0) {
          await tx.leadTag.createMany({
            data: body.tags.map((tag: string) => ({
              leadId: created.id,
              tag,
            })),
          });
        }

        return created;
      });
    });

    // Fetch complete lead with relations
    const completeLead = await db.lead.findUnique({
      where: { id: lead.id },
      include: {
        region: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        tags: true,
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_LEAD,
      entityType: 'Lead',
      entityId: lead.id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Trigger automation (non-blocking)
    executeAutomation('LEAD_CREATED', {
      leadId: lead.id,
      userId,
      source: body.source || 'DIRECT_CALL',
    }).catch((err) => { log.error('Automation failed:', err); });

    // Prepare for response
    const preparedLead = prepareLeadsForResponse([completeLead])[0];

    return jsonResponse(preparedLead, 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Leads POST error:', error);
    return errorResponse(ERRORS.LEAD_CREATE_ERROR, 500);
  }
}
