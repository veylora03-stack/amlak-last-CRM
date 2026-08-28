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
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';

const log = createLogger('LeadTags');

// ── POST /api/leads/[id]/tags — Add a tag to a lead ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);
    const tag = body.tag?.trim();

    if (!tag) {
      return errorResponse('تگ الزامی است', 400);
    }

    // Check lead exists
    const lead = await db.lead.findUnique({ where: { id } });
    if (!lead || lead.deletedAt) {
      return errorResponse('سرنخ یافت نشد', 404);
    }

    // Check if tag already exists
    const existing = await db.leadTag.findUnique({
      where: { leadId_tag: { leadId: id, tag } },
    });
    if (existing) {
      return errorResponse('این تگ قبلاً ثبت شده', 409);
    }

    const newTag = await db.leadTag.create({
      data: { leadId: id, tag },
    });

    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_LEAD,
      entityType: 'Lead',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt({ action: 'add_tag', tag })),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(newTag, 201);
  } catch (error) {
    log.error('Lead tags POST error:', error);
    return errorResponse('خطا در افزودن تگ', 500);
  }
}

// ── DELETE /api/leads/[id]/tags — Remove a tag from a lead ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;
    const url = new URL(request.url);
    let tagId = url.searchParams.get('tagId');
    if (!tagId) {
      try {
        const body = await parseRequestBody(request);
        tagId = body.tagId;
      } catch (e) {
        if (e instanceof JsonParseError) return errorResponse(e.message, 400);
        /* body not JSON or empty — ignore */
      }
    }

    if (!tagId) {
      return errorResponse('شناسه تگ الزامی است', 400);
    }

    // Check lead exists
    const lead = await db.lead.findUnique({ where: { id } });
    if (!lead || lead.deletedAt) {
      return errorResponse('سرنخ یافت نشد', 404);
    }

    // Check tag exists and belongs to this lead
    const tag = await db.leadTag.findUnique({ where: { id: tagId } });
    if (!tag || tag.leadId !== id) {
      return errorResponse('تگ یافت نشد', 404);
    }

    await db.leadTag.delete({ where: { id: tagId } });

    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_LEAD,
      entityType: 'Lead',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt({ action: 'remove_tag', tag: tag.tag })),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'تگ حذف شد', id: tagId });
  } catch (error) {
    log.error('Lead tags DELETE error:', error);
    return errorResponse('خطا در حذف تگ', 500);
  }
}
