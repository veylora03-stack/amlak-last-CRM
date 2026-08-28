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
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { isValidLeadTransition, adjustLeadScore, SCORE_FACTORS } from '@/lib/lead-scoring';
import { executeAutomation } from '@/lib/automation-engine';
import { prepareLeadForResponse } from '@/lib/lead-encryption';

const log = createLogger('LeadStatus');

// ── POST /api/leads/[id]/status — Change lead status ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;
    const body = await parseRequestBody(request);

    if (!body.status) {
      return errorResponse('وضعیت جدید الزامی است', 400);
    }

    // Validate enum
    const enumErr = validateEnum('وضعیت سرنخ', body.status, 'leadStatus');
    if (enumErr) return enumErr;

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط سرنخ‌های خود را می‌توانید تغییر دهید', 403);
    }

    // Validate transition
    if (!isValidLeadTransition(existing.status, body.status)) {
      return errorResponse(`انتقال از ${existing.status} به ${body.status} نامعتبر است`, 400);
    }

    const oldStatus = existing.status;

    // Update within transaction + adjust score
    await db.$transaction(async (tx) => {
      await tx.lead.update({
        where: { id },
        data: { status: body.status },
      });

      // Auto-adjust score based on status change
      if (body.status === 'CONTACTED') {
        await adjustLeadScore(id, 'PHONE_VERIFIED', 'Lead contacted — phone verified', tx);
      } else if (body.status === 'VISIT_SCHEDULED') {
        await adjustLeadScore(id, 'VISIT_SCHEDULED', 'Property visit scheduled', tx);
      } else if (body.status === 'NEGOTIATION') {
        await adjustLeadScore(id, 'NEGOTIATION_STARTED', 'Negotiation started', tx);
      } else if (body.status === 'WON') {
        await adjustLeadScore(id, 'CONTRACT_SIGNED', 'Lead won — contract signed', tx);
      } else if (body.status === 'LOST') {
        await adjustLeadScore(id, 'INACTIVITY_DEDUCTION', 'Lead lost', tx);
      }
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.LEAD_STATUS_CHANGE,
      entityType: 'Lead',
      entityId: id,
      oldValue: JSON.stringify({ status: oldStatus }),
      newValue: JSON.stringify({ status: body.status }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Trigger automation (non-blocking)
    executeAutomation('LEAD_STATUS_CHANGED', {
      leadId: id,
      oldStatus,
      newStatus: body.status,
      userId,
    }).catch((err) => { log.error('Automation failed:', err); });

    const updated = await db.lead.findUnique({
      where: { id },
      include: {
        region: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, name: true } },
        tags: true,
      },
    });

    return jsonResponse(prepareLeadForResponse(serializeBigInt(updated)));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Lead status POST error:', error);
    return errorResponse(ERRORS.LEAD_UPDATE_ERROR, 500);
  }
}
