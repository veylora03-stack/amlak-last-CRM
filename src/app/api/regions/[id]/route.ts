import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, jsonResponse, errorResponse } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { invalidateRegionsCache } from '@/lib/cache';

const log = createLogger('RegionDetail');

// ── Region/Neighborhood detail + soft delete ──
// DELETE previously did not exist at all for regions/neighborhoods — the
// REGION_DELETE permission in the access matrix was dead code. This route
// implements SOFT delete (deletedAt) so historical references (properties,
// customers, requirement join rows) stay intact and items can be restored.

interface DetectedEntity {
  type: 'region' | 'neighborhood';
  region?: { id: string; name: string; city: string; deletedAt: Date | null; isActive: boolean };
  neighborhood?: { id: string; name: string; regionId: string; deletedAt: Date | null; isActive: boolean };
}

async function detectEntity(id: string): Promise<DetectedEntity | null> {
  const region = await db.region.findUnique({ where: { id } });
  if (region) {
    return {
      type: 'region',
      region: {
        id: region.id,
        name: region.name,
        city: region.city,
        deletedAt: region.deletedAt,
        isActive: region.isActive,
      },
    };
  }
  const neighborhood = await db.neighborhood.findUnique({ where: { id } });
  if (neighborhood) {
    return {
      type: 'neighborhood',
      neighborhood: {
        id: neighborhood.id,
        name: neighborhood.name,
        regionId: neighborhood.regionId,
        deletedAt: neighborhood.deletedAt,
        isActive: neighborhood.isActive,
      },
    };
  }
  return null;
}

/** GET — entity details + usage stats (powers the delete-confirm dialog) */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'PROPERTY_READ');
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;
    const found = await detectEntity(id);
    if (!found) return errorResponse('منطقه یا محله یافت نشد', 404);

    if (found.type === 'region') {
      const [neighborhoods, properties, customers, leads, requirements] = await Promise.all([
        db.neighborhood.count({ where: { regionId: id, deletedAt: null } }),
        db.property.count({ where: { regionId: id } }),
        db.customer.count({ where: { regionId: id } }),
        db.lead.count({ where: { regionId: id } }),
        db.requirementRegion.count({ where: { regionId: id } }),
      ]);
      return jsonResponse({
        type: 'region',
        entity: found.region,
        stats: { neighborhoods, properties, customers, leads, requirements },
      });
    }

    const [properties, requirements] = await Promise.all([
      db.property.count({ where: { neighborhoodId: id } }),
      db.requirementNeighborhood.count({ where: { neighborhoodId: id } }),
    ]);
    return jsonResponse({
      type: 'neighborhood',
      entity: found.neighborhood,
      stats: { properties, requirements },
    });
  } catch (error) {
    log.error('Region detail GET error:', error);
    return errorResponse(ERRORS.REGION_GET_ERROR, 500);
  }
}

/** DELETE — soft delete (ADMIN only, per REGION_DELETE permission)
 *  DELETE ?hard=true — PERMANENT purge of an already soft-deleted item
 *  (ADMIN only). Guarded: only allowed when the entity has ZERO usage
 *  (properties / customers / leads / requirement links), so no historical
 *  data ever loses its region/neighborhood reference. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'REGION_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const { id } = await params;
    const hard = new URL(request.url).searchParams.get('hard') === 'true';
    const found = await detectEntity(id);
    if (!found) return errorResponse('منطقه یا محله یافت نشد', 404);

    const now = new Date();
    const ipAddress = request.headers.get('x-forwarded-for') || null;

    /** Persian-digit helper for user-facing count messages */
    const toFa = (n: number) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

    if (found.type === 'region' && found.region) {
      if (hard) {
        // ── Permanent purge — only for already soft-deleted, zero-usage regions ──
        if (!found.region.deletedAt) return errorResponse('حذف دائمی فقط برای آیتم‌های حذف‌شده ممکن است — ابتدا آن را حذف کنید', 409);

        const nbhdIds = (await db.neighborhood.findMany({
          where: { regionId: id },
          select: { id: true },
        })).map(n => n.id);

        const [properties, customers, leads, requirements, nbhdRequirements] = await Promise.all([
          db.property.count({ where: { OR: [{ regionId: id }, { neighborhoodId: { in: nbhdIds } }] } }),
          db.customer.count({ where: { regionId: id } }),
          db.lead.count({ where: { regionId: id } }),
          db.requirementRegion.count({ where: { regionId: id } }),
          db.requirementNeighborhood.count({ where: { neighborhoodId: { in: nbhdIds } } }),
        ]);

        if (properties > 0 || customers > 0 || leads > 0 || requirements > 0 || nbhdRequirements > 0) {
          return errorResponse(
            `حذف دائمی ممکن نیست: این منطقه هنوز استفاده شده است (${toFa(properties)} ملک، ${toFa(customers)} مشتری، ${toFa(leads)} لید، ${toFa(requirements + nbhdRequirements)} درخواست)`,
            409
          );
        }

        // FK cascade removes the (unused) neighborhoods; customer/lead FKs are
        // SetNull/zero here, requirement FKs are Restrict but already zero
        await db.region.delete({ where: { id } });

        await createAuditLog({
          userId,
          action: AUDIT_ACTIONS.DELETE_REGION,
          entityType: 'Region',
          entityId: id,
          oldValue: JSON.stringify(found.region),
          newValue: JSON.stringify({ permanent: true, name: found.region.name }),
          ipAddress,
        });

        invalidateRegionsCache();
        return jsonResponse({
          message: `منطقه «${found.region.name}» برای همیشه حذف شد`,
          id,
          type: 'region',
          permanent: true,
        });
      }

      if (found.region.deletedAt) return errorResponse('این منطقه قبلاً حذف شده است', 409);

      const [neighborhoods, properties, customers, leads, requirements] = await Promise.all([
        db.neighborhood.count({ where: { regionId: id, deletedAt: null } }),
        db.property.count({ where: { regionId: id } }),
        db.customer.count({ where: { regionId: id } }),
        db.lead.count({ where: { regionId: id } }),
        db.requirementRegion.count({ where: { regionId: id } }),
      ]);

      // NOTE: interactive transaction form — the project's db.ts wraps the
      // Prisma client in a Proxy, which breaks the array form of $transaction
      // ("All elements of the array need to be Prisma Client promises")
      const updated = await db.$transaction(async (tx) => {
        const u = await tx.region.update({ where: { id }, data: { deletedAt: now, isActive: false } });
        // cascade soft delete to non-deleted neighborhoods of this region
        await tx.neighborhood.updateMany({
          where: { regionId: id, deletedAt: null },
          data: { deletedAt: now, isActive: false },
        });
        return u;
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.DELETE_REGION,
        entityType: 'Region',
        entityId: id,
        oldValue: JSON.stringify(found.region),
        newValue: JSON.stringify(updated),
        ipAddress,
      });

      invalidateRegionsCache();

      return jsonResponse({
        message: `منطقه «${found.region.name}» حذف شد`,
        id,
        type: 'region',
        stats: { neighborhoods, properties, customers, leads, requirements },
      });
    }

    if (found.neighborhood) {
      if (hard) {
        // ── Permanent purge — only for already soft-deleted, zero-usage neighborhoods ──
        if (!found.neighborhood.deletedAt) return errorResponse('حذف دائمی فقط برای آیتم‌های حذف‌شده ممکن است — ابتدا آن را حذف کنید', 409);

        const [properties, requirements] = await Promise.all([
          db.property.count({ where: { neighborhoodId: id } }),
          db.requirementNeighborhood.count({ where: { neighborhoodId: id } }),
        ]);

        if (properties > 0 || requirements > 0) {
          return errorResponse(
            `حذف دائمی ممکن نیست: این محله هنوز استفاده شده است (${toFa(properties)} ملک، ${toFa(requirements)} درخواست)`,
            409
          );
        }

        await db.neighborhood.delete({ where: { id } });

        await createAuditLog({
          userId,
          action: AUDIT_ACTIONS.DELETE_NEIGHBORHOOD,
          entityType: 'Neighborhood',
          entityId: id,
          oldValue: JSON.stringify(found.neighborhood),
          newValue: JSON.stringify({ permanent: true, name: found.neighborhood.name }),
          ipAddress,
        });

        invalidateRegionsCache();
        return jsonResponse({
          message: `محله «${found.neighborhood.name}» برای همیشه حذف شد`,
          id,
          type: 'neighborhood',
          permanent: true,
        });
      }

      if (found.neighborhood.deletedAt) return errorResponse('این محله قبلاً حذف شده است', 409);

      const [properties, requirements] = await Promise.all([
        db.property.count({ where: { neighborhoodId: id } }),
        db.requirementNeighborhood.count({ where: { neighborhoodId: id } }),
      ]);

      const updated = await db.neighborhood.update({
        where: { id },
        data: { deletedAt: now, isActive: false },
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.DELETE_NEIGHBORHOOD,
        entityType: 'Neighborhood',
        entityId: id,
        oldValue: JSON.stringify(found.neighborhood),
        newValue: JSON.stringify(updated),
        ipAddress,
      });

      invalidateRegionsCache();

      return jsonResponse({
        message: `محله «${found.neighborhood.name}» حذف شد`,
        id,
        type: 'neighborhood',
        stats: { properties, requirements },
      });
    }

    return errorResponse('منطقه یا محله یافت نشد', 404);
  } catch (error) {
    log.error('Region DELETE error:', error instanceof Error ? `${error.message}\n${error.stack}` : error);
    return errorResponse(ERRORS.REGION_DELETE_ERROR, 500);
  }
}
