import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  serializeBigInt,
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
import { prepareLeadForResponse, encryptLeadFields, normalizePhone } from '@/lib/lead-encryption';
import { isEncrypted, encryptField, hashField } from '@/lib/encryption';

const log = createLogger('Lead');

// ── GET /api/leads/[id] — Get single lead ──
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const lead = await db.lead.findUnique({
      where: { id },
      include: {
        region: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        tags: true,
        scoreHistory: {
          orderBy: { changedAt: 'desc' },
          take: 10,
        },
        deals: {
          where: { deletedAt: null },
          select: { id: true, code: true, title: true, stage: true, value: true },
        },
      },
    });

    if (!lead || lead.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && lead.assignedUserId !== userId) {
      return errorResponse('شما فقط سرنخ‌های خود را می‌توانید مشاهده کنید', 403);
    }

    return jsonResponse(prepareLeadForResponse(lead));
  } catch (error) {
    log.error('Lead GET error:', error);
    return errorResponse(ERRORS.LEAD_GET_ERROR, 500);
  }
}

// ── PUT /api/leads/[id] — Update a lead ──
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    // Check lead exists
    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط سرنخ‌های خود را می‌توانید ویرایش کنید', 403);
    }

    // ── Enum validation ──
    const enumErr =
      validateEnum('وضعیت سرنخ', body.status, 'leadStatus') ||
      validateEnum('منبع سرنخ', body.source, 'leadSource');
    if (enumErr) return enumErr;

    // ── Phone validation ──
    if (body.phonePrimary) {
      const phoneErr = validatePhone('تلفن اصلی', body.phonePrimary);
      if (phoneErr) return phoneErr;
    }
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

    // ── Duplicate phone check if phone changed ──
    if (body.phonePrimary && body.phonePrimary !== existing.phonePrimary) {
      const normalizedPhone = normalizePhone(body.phonePrimary);
      if (normalizedPhone) {
        const phoneHash = hashField(normalizedPhone);
        const phoneExists = await db.lead.findFirst({
          where: {
            phoneHash,
            deletedAt: null,
            id: { not: id },
          },
        });
        if (phoneExists) {
          return jsonResponse({
            warning: true,
            message: ERRORS.LEAD_DUPLICATE_PHONE,
            existingLeadId: phoneExists.id,
            existingLeadCode: phoneExists.code,
          }, 409);
        }
      }
    }

    // Build update data
    const updateData: Record<string, unknown> = {};

    const allowedFields = [
      'firstName', 'lastName', 'email', 'company', 'title',
      'source', 'status', 'score', 'description', 'regionId',
      'assignedUserId', 'isActive',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // ── Encrypt phone fields if changed ──
    if (updateData.phonePrimary !== undefined || body.phonePrimary) {
      const rawPhone = body.phonePrimary || existing.phonePrimary;
      if (rawPhone && !isEncrypted(rawPhone)) {
        const normalized = normalizePhone(rawPhone);
        if (normalized) {
          updateData.phoneHash = hashField(normalized);
        }
        updateData.phonePrimary = encryptField(rawPhone);
      }
    }

    if (body.phoneSecondary !== undefined) {
      if (body.phoneSecondary && !isEncrypted(body.phoneSecondary)) {
        updateData.phoneSecondary = encryptField(body.phoneSecondary);
      } else {
        updateData.phoneSecondary = body.phoneSecondary;
      }
    }

    // BigInt estimatedValue
    if (body.estimatedValue !== undefined) {
      updateData.estimatedValue = body.estimatedValue ? BigInt(body.estimatedValue) : null;
    }

    // Auto-generate fullName if firstName/lastName changed
    if (body.firstName || body.lastName) {
      updateData.fullName = `${body.firstName || existing.firstName} ${body.lastName || existing.lastName}`.trim();
    }

    const lead = await db.lead.update({
      where: { id },
      data: updateData,
    });

    // Update tags if provided
    if (body.tags && Array.isArray(body.tags)) {
      await db.leadTag.deleteMany({ where: { leadId: id } });
      if (body.tags.length > 0) {
        await db.leadTag.createMany({
          data: body.tags.map((tag: string) => ({
            leadId: id,
            tag,
          })),
        });
      }
    }

    // Fetch complete updated lead
    const completeLead = await db.lead.findUnique({
      where: { id },
      include: {
        region: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        tags: true,
        scoreHistory: {
          orderBy: { changedAt: 'desc' },
          take: 10,
        },
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_LEAD,
      entityType: 'Lead',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(prepareLeadForResponse(completeLead));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Lead PUT error:', error);
    return errorResponse(ERRORS.LEAD_UPDATE_ERROR, 500);
  }
}

// ── DELETE /api/leads/[id] — Soft delete a lead ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط سرنخ‌های خود را می‌توانید حذف کنید', 403);
    }

    // Soft delete
    await db.lead.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE_LEAD,
      entityType: 'Lead',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt(existing)),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'سرنخ با موفقیت حذف شد', id });
  } catch (error) {
    log.error('Lead DELETE error:', error);
    return errorResponse(ERRORS.LEAD_DELETE_ERROR, 500);
  }
}
