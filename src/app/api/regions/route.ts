import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, getPaginationParams, getSearchParams, paginatedResponse, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody, validateStringLength, safeParseInt } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { regionsCache, invalidateRegionsCache } from '@/lib/cache';

const log = createLogger('Regions');

export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'PROPERTY_READ');
    if (authResult instanceof NextResponse) return authResult;

    // ── Regions default to pageSize=100 (not the global default of 20) ──
    // Dropdowns and forms consume this list without explicit params — with the
    // old default of 20, any workspace with >20 regions silently lost regions
    // from every form/selector in the app.
    const url = new URL(request.url);
    const params = getSearchParams(request);
    const page = Math.max(1, safeParseInt(url.searchParams.get('page')) ?? 1);
    const pageSize = Math.min(100, Math.max(1, safeParseInt(url.searchParams.get('pageSize')) ?? 100));
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // ── Phase 6: LRU cache for regions (rarely changes) ──
    // Only cache unfiltered, unpaged requests (simple region list for dropdowns)
    const search = params.get('search');
    const city = params.get('city');
    const includeInactive = params.get('includeInactive') === 'true';
    const includeDeleted = params.get('includeDeleted') === 'true';
    const isSimpleListRequest = !search && !city && !includeInactive && !includeDeleted && page === 1 && pageSize === 100;

    if (isSimpleListRequest) {
      const cached = regionsCache.get('all');
      if (cached) {
        return jsonResponse(cached);
      }
    }

    // ── Soft-delete awareness (B4 FIX continuation) ──
    // deletedAt was in the schema but never filtered — soft-deleted regions and
    // neighborhoods still leaked into every list and form selector.
    const where: Record<string, unknown> = {};
    if (!includeDeleted) where.deletedAt = null;
    if (!includeInactive) where.isActive = true;

    // ── Search filter ──
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { city: { contains: search } },
      ];
    }

    // ── City filter ──
    if (city) {
      where.city = city;
    }

    const neighborhoodWhere: Record<string, unknown> = {};
    if (!includeDeleted) neighborhoodWhere.deletedAt = null;
    if (!includeInactive) neighborhoodWhere.isActive = true;

    const [regions, total, nbhdPropertyCounts, nbhdRequirementCounts] = await Promise.all([
      db.region.findMany({
        where,
        include: {
          neighborhoods: {
            where: neighborhoodWhere,
            orderBy: { sortOrder: 'asc' },
          },
          // ── Usage stats for the management UI (additive — consumers only
          // read name/neighborhoods, extra keys are ignored) ──
          _count: {
            select: { properties: true, customers: true, leads: true, requirements: true },
          },
        },
        skip,
        take,
        orderBy: { sortOrder: 'asc' },
      }),
      db.region.count({ where }),
      // per-neighborhood property counts (Prisma doesn't allow _count inside
      // relation include args, so aggregate separately and merge below)
      db.property.groupBy({
        by: ['neighborhoodId'],
        _count: { _all: true },
      }),
      // per-neighborhood requirement link counts (same merge pattern)
      db.requirementNeighborhood.groupBy({
        by: ['neighborhoodId'],
        _count: { _all: true },
      }),
    ]);

    const nbhdCountMap = new Map<string, number>(
      nbhdPropertyCounts
        .filter((g): g is typeof g & { neighborhoodId: string } => g.neighborhoodId !== null)
        .map(g => [g.neighborhoodId, g._count._all])
    );
    const nbhdReqMap = new Map<string, number>(
      nbhdRequirementCounts
        .filter((g): g is typeof g & { neighborhoodId: string } => g.neighborhoodId !== null)
        .map(g => [g.neighborhoodId, g._count._all])
    );
    for (const region of regions) {
      for (const n of region.neighborhoods) {
        (n as unknown as { _count: { properties: number; requirements: number } })._count = {
          properties: nbhdCountMap.get(n.id) || 0,
          requirements: nbhdReqMap.get(n.id) || 0,
        };
      }
    }

    const result = paginatedResponse(regions, total, page, pageSize);

    // ── Cache simple list requests ──
    if (isSimpleListRequest) {
      regionsCache.set('all', result);
    }

    return jsonResponse(result);
  } catch (error) {
    log.error('Regions GET error:', error);
    return errorResponse(ERRORS.REGION_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'REGION_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const body = await parseRequestBody(request);

    // Create a new region
    if (body.type === 'region' || !body.type) {
      if (!body.name || String(body.name).trim() === '') {
        return errorResponse('نام منطقه الزامی است', 400);
      }

      // C13 FIX: String length validation
      const strErr = validateStringLength('نام منطقه', body.name, 100)
        || validateStringLength('شهر', body.city, 50);
      if (strErr) return strErr;

      const city = String(body.city || 'اصفهان').trim() || 'اصفهان';
      const name = String(body.name).trim();
      const existing = await db.region.findFirst({ where: { city, name, deletedAt: null } });
      if (existing) return errorResponse('منطقه با این نام در این شهر قبلا ثبت شده', 409);

      const region = await db.region.create({
        data: {
          name,
          city,
          isActive: true,
          sortOrder: body.sortOrder || 0,
        },
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.CREATE_REGION,
        entityType: 'Region',
        entityId: region.id,
        newValue: JSON.stringify(serializeBigInt(region)),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });

      // ── Phase 6: Invalidate regions cache on create ──
      invalidateRegionsCache();

      return jsonResponse(region, 201);
    }

    // Create a new neighborhood
    if (body.type === 'neighborhood') {
      if (!body.name || String(body.name).trim() === '') return errorResponse('نام محله الزامی است', 400);
      if (!body.regionId) return errorResponse('شناسه منطقه الزامی است', 400);

      // C13 FIX: String length validation
      const strErr = validateStringLength('نام محله', body.name, 100)
        || validateStringLength('زیرمحله', body.subNeighborhood, 100);
      if (strErr) return strErr;

      const region = await db.region.findFirst({ where: { id: body.regionId, deletedAt: null } });
      if (!region) return errorResponse('منطقه پیدا نشد', 404);

      const name = String(body.name).trim();
      const existing = await db.neighborhood.findFirst({
        where: { name, regionId: body.regionId, deletedAt: null },
      });
      if (existing) return errorResponse('محله با این نام در این منطقه قبلا ثبت شده', 409);

      const neighborhood = await db.neighborhood.create({
        data: {
          name,
          subNeighborhood: body.subNeighborhood || null,
          regionId: body.regionId,
          isActive: true,
          sortOrder: body.sortOrder || 0,
        },
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.CREATE_NEIGHBORHOOD,
        entityType: 'Neighborhood',
        entityId: neighborhood.id,
        newValue: JSON.stringify(serializeBigInt(neighborhood)),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });

      // ── Phase 6: Invalidate regions cache on neighborhood create ──
      invalidateRegionsCache();

      return jsonResponse(neighborhood, 201);
    }

    return errorResponse('type باید region یا neighborhood باشد', 400);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Regions POST error:', error);
    return errorResponse(ERRORS.REGION_CREATE_ERROR, 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'REGION_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const body = await parseRequestBody(request);

    // Update a region
    if (body.type === 'region') {
      if (!body.id) return errorResponse('شناسه منطقه الزامی است', 400);

      const existing = await db.region.findUnique({ where: { id: body.id } });
      if (!existing) return errorResponse('منطقه پیدا نشد', 404);
      if (existing.deletedAt) return errorResponse('این منطقه حذف شده است — ابتدا آن را بازیابی کنید', 400);

      // ── Trim and validate name — reject whitespace-only names ──
      const trimmedName = body.name?.trim();
      const trimmedCity = body.city !== undefined ? String(body.city || '').trim() : undefined;

      const finalName = trimmedName || existing.name;
      const finalCity = trimmedCity || existing.city;

      // ── Duplicate check when name OR city changes (city is now editable) ──
      if (finalName !== existing.name || finalCity !== existing.city) {
        const nameStrErr = validateStringLength('نام منطقه', finalName, 100);
        if (nameStrErr) return nameStrErr;
        const cityStrErr = validateStringLength('شهر', finalCity, 50);
        if (cityStrErr) return cityStrErr;
        const duplicate = await db.region.findFirst({
          where: { city: finalCity, name: finalName, id: { not: body.id }, deletedAt: null },
        });
        if (duplicate) return errorResponse('منطقه با این نام در این شهر قبلا ثبت شده', 409);
      }

      const updated = await db.region.update({
        where: { id: body.id },
        data: {
          name: finalName,
          city: finalCity,
          isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
          sortOrder: body.sortOrder !== undefined ? body.sortOrder : existing.sortOrder,
        },
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.UPDATE_REGION,
        entityType: 'Region',
        entityId: body.id,
        oldValue: JSON.stringify(serializeBigInt(existing)),
        newValue: JSON.stringify(serializeBigInt(updated)),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });

      // ── Phase 6: Invalidate regions cache on update ──
      invalidateRegionsCache();

      return jsonResponse(updated);
    }

    // Update a neighborhood
    if (body.type === 'neighborhood') {
      if (!body.id) return errorResponse('شناسه محله الزامی است', 400);

      const existing = await db.neighborhood.findUnique({ where: { id: body.id } });
      if (!existing) return errorResponse('محله پیدا نشد', 404);
      if (existing.deletedAt) return errorResponse('این محله حذف شده است — ابتدا آن را بازیابی کنید', 400);

      // ── FIX: neighborhoods can now MOVE between regions ──
      const targetRegionId = body.regionId || existing.regionId;
      if (targetRegionId !== existing.regionId) {
        const targetRegion = await db.region.findFirst({ where: { id: targetRegionId, deletedAt: null } });
        if (!targetRegion) return errorResponse('منطقه مقصد پیدا نشد', 404);
      }

      // ── FIX: trim + duplicate check (previously missing — two same-name
      // neighborhoods could exist in one region via edit) ──
      const trimmedName = body.name?.trim();
      const finalName = trimmedName || existing.name;
      if (finalName !== existing.name || targetRegionId !== existing.regionId) {
        const nameStrErr = validateStringLength('نام محله', finalName, 100);
        if (nameStrErr) return nameStrErr;
        const duplicate = await db.neighborhood.findFirst({
          where: { name: finalName, regionId: targetRegionId, id: { not: body.id }, deletedAt: null },
        });
        if (duplicate) return errorResponse('محله با این نام در این منطقه قبلا ثبت شده', 409);
      }

      const subStrErr = validateStringLength('زیرمحله', body.subNeighborhood, 100);
      if (subStrErr) return subStrErr;

      const updated = await db.neighborhood.update({
        where: { id: body.id },
        data: {
          name: finalName,
          subNeighborhood: body.subNeighborhood !== undefined ? body.subNeighborhood : existing.subNeighborhood,
          regionId: targetRegionId,
          isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
          sortOrder: body.sortOrder !== undefined ? body.sortOrder : existing.sortOrder,
        },
      });

      await createAuditLog({
        userId,
        action: AUDIT_ACTIONS.UPDATE_NEIGHBORHOOD,
        entityType: 'Neighborhood',
        entityId: body.id,
        oldValue: JSON.stringify(serializeBigInt(existing)),
        newValue: JSON.stringify(serializeBigInt(updated)),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });

      // ── Phase 6: Invalidate regions cache on neighborhood update ──
      invalidateRegionsCache();

      return jsonResponse(updated);
    }

    return errorResponse('type باید region یا neighborhood باشد', 400);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Regions PUT error:', error);
    return errorResponse(ERRORS.REGION_UPDATE_ERROR, 500);
  }
}
