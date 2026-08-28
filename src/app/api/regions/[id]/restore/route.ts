import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, jsonResponse, errorResponse } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { invalidateRegionsCache } from '@/lib/cache';

const log = createLogger('RegionRestore');

/** POST /api/regions/[id]/restore — undo a soft delete (ADMIN + MANAGER) */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'REGION_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;

    // auto-detect entity type (region first, then neighborhood)
    const region = await db.region.findUnique({ where: { id } });
    const ipAddress = request.headers.get('x-forwarded-for') || null;

    if (region) {
      if (!region.deletedAt) return errorResponse('این منطقه حذف نشده است', 409);

      // NOTE: interactive transaction form — the project's db.ts Proxy breaks
      // the array form of $transaction
      const updated = await db.$transaction(async (tx) => {
        const u = await tx.region.update({ where: { id }, data: { deletedAt: null, isActive: true } });
        // restore neighborhoods that were soft-deleted along with the region
        await tx.neighborhood.updateMany({
          where: { regionId: id, deletedAt: { not: null } },
          data: { deletedAt: null, isActive: true },
        });
        return u;
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.RESTORE_REGION,
        entityType: 'Region',
        entityId: id,
        oldValue: JSON.stringify(region),
        newValue: JSON.stringify(updated),
        ipAddress,
      });

      invalidateRegionsCache();

      return jsonResponse({ message: `منطقه «${region.name}» بازیابی شد`, id, type: 'region' });
    }

    const neighborhood = await db.neighborhood.findUnique({ where: { id } });
    if (neighborhood) {
      if (!neighborhood.deletedAt) return errorResponse('این محله حذف نشده است', 409);

      const updated = await db.neighborhood.update({
        where: { id },
        data: { deletedAt: null, isActive: true },
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.RESTORE_NEIGHBORHOOD,
        entityType: 'Neighborhood',
        entityId: id,
        oldValue: JSON.stringify(neighborhood),
        newValue: JSON.stringify(updated),
        ipAddress,
      });

      invalidateRegionsCache();

      return jsonResponse({ message: `محله «${neighborhood.name}» بازیابی شد`, id, type: 'neighborhood' });
    }

    return errorResponse('منطقه یا محله یافت نشد', 404);
  } catch (error) {
    log.error('Region restore error:', error);
    return errorResponse(ERRORS.REGION_RESTORE_ERROR, 500);
  }
}
