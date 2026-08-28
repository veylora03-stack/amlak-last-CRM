import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  serializeBigInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { decryptRelatedEntities } from '@/lib/field-encryption';

const log = createLogger('DealPipeline');

// ── GET /api/deals/pipeline — Get pipeline view (deals grouped by stage) ──
export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'DEAL_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    // Build base filter
    const where: Record<string, unknown> = {
      deletedAt: null,
    };

    // Consultant scope
    if (role === 'CONSULTANT') {
      where.assignedUserId = userId;
    }

    // Fetch active deals (safety limit: 500 to prevent unbounded memory load)
    const deals = await db.deal.findMany({
      where,
      take: 500,
      include: {
        lead: { select: { id: true, code: true, fullName: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        property: { select: { id: true, code: true, title: true } },
        assignedUser: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Group by stage
    const pipeline: Record<string, unknown[]> = {
      QUALIFICATION: [],
      PROPOSAL: [],
      NEGOTIATION: [],
      CLOSING: [],
      WON: [],
      LOST: [],
    };

    for (const deal of deals) {
      const stage = deal.stage as string;
      if (!pipeline[stage]) pipeline[stage] = [];
      pipeline[stage].push(serializeBigInt(deal));
    }

    return jsonResponse(decryptRelatedEntities(pipeline));
  } catch (error) {
    log.error('Deal pipeline GET error:', error);
    return errorResponse(ERRORS.DEAL_GET_ERROR, 500);
  }
}
