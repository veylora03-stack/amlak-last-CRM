import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  parseRequestBody,
  AUDIT_ACTIONS,
  createAuditLog,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
const log = createLogger('CustomerTags');

// ── POST /api/customers/[id]/tags — Add a tag to a customer ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'CUSTOMER_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);
    const tag = body.tag?.trim();

    if (!tag) {
      return errorResponse('تگ الزامی است', 400);
    }

    // Check customer exists
    const customer = await db.customer.findUnique({ where: { id } });
    if (!customer || customer.deletedAt) {
      return errorResponse('مشتری یافت نشد', 404);
    }

    // Check if tag already exists
    const existing = await db.customerTag.findUnique({
      where: { customerId_tag: { customerId: id, tag } },
    });
    if (existing) {
      return errorResponse('این تگ قبلاً ثبت شده', 409);
    }

    const newTag = await db.customerTag.create({
      data: { customerId: id, tag },
    });

    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_CUSTOMER,
      entityType: 'Customer',
      entityId: id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt({ action: 'add_tag', tag })),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(newTag, 201);
  } catch (error) {
    log.error('Customer tags POST error:', error);
    return errorResponse('خطا در افزودن تگ', 500);
  }
}

// ── DELETE /api/customers/[id]/tags — Remove a tag from a customer ──
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'CUSTOMER_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;
    const url = new URL(request.url);
    // Accept tagId from query params OR from request body
    let tagId = url.searchParams.get('tagId');
    if (!tagId) {
      try {
        const body = await request.json();
        tagId = body.tagId;
      } catch { /* body not JSON or empty — ignore */ }
    }

    if (!tagId) {
      return errorResponse('شناسه تگ الزامی است', 400);
    }

    // Check customer exists
    const customer = await db.customer.findUnique({ where: { id } });
    if (!customer || customer.deletedAt) {
      return errorResponse('مشتری یافت نشد', 404);
    }

    // Check tag exists and belongs to this customer
    const tag = await db.customerTag.findUnique({ where: { id: tagId } });
    if (!tag || tag.customerId !== id) {
      return errorResponse('تگ یافت نشد', 404);
    }

    await db.customerTag.delete({ where: { id: tagId } });

    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_CUSTOMER,
      entityType: 'Customer',
      entityId: id,
      oldValue: JSON.stringify(serializeBigInt({ action: 'remove_tag', tag: tag.tag })),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'تگ حذف شد', id: tagId });
  } catch (error) {
    log.error('Customer tags DELETE error:', error);
    return errorResponse('خطا در حذف تگ', 500);
  }
}
