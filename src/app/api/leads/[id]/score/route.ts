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
  validateRange,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { setLeadScore } from '@/lib/lead-scoring';

const log = createLogger('LeadScore');

// ── POST /api/leads/[id]/score — Manual score adjustment (MANAGER/ADMIN only) ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Only MANAGER and ADMIN can manually adjust score
    const authResult = await requirePermission(request, 'LEAD_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    if (role !== 'ADMIN' && role !== 'MANAGER') {
      return errorResponse('تنها مدیر و مدیر سیستم می‌توانند امتیاز را تنظیم کنند', 403);
    }

    const { id } = await params;
    const body = await parseRequestBody(request);

    if (body.score === undefined || body.score === null) {
      return errorResponse('امتیاز (score) الزامی است', 400);
    }

    // Validate score range
    const rangeErr = validateRange('امتیاز', body.score, 0, 100);
    if (rangeErr) return rangeErr;

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Set score with history recording
    await db.$transaction(async (tx) => {
      await setLeadScore(id, body.score, body.reason || 'Manual score adjustment', tx);
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.LEAD_SCORE_CHANGE,
      entityType: 'Lead',
      entityId: id,
      oldValue: JSON.stringify({ score: existing.score }),
      newValue: JSON.stringify({ score: body.score, reason: body.reason || 'Manual score adjustment' }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    const updated = await db.lead.findUnique({
      where: { id },
      select: { id: true, code: true, score: true },
    });

    return jsonResponse(serializeBigInt(updated));
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Lead score POST error:', error);
    return errorResponse(ERRORS.LEAD_UPDATE_ERROR, 500);
  }
}
