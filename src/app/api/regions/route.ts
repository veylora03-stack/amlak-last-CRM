import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, getPaginationParams, getSearchParams, paginatedResponse, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody, validateStringLength } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { regionsCache, invalidateRegionsCache } from '@/lib/cache';

const log = createLogger('Regions');

export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'PROPERTY_READ');
    if (authResult instanceof NextResponse) return authResult;

    const { page, pageSize, skip, take } = getPaginationParams(request);
    const params = getSearchParams(request);

    // ── Phase 6: LRU cache for regions (rarely changes) ──
    // Only cache unfiltered, unpaged requests (simple region list for dropdowns)
    const search = params.get('search');
    const city = params.get('city');
    const includeInactive = params.get('includeInactive');
    const isSimpleListRequest = !search && !city && includeInactive !== 'true' && page === 1 && pageSize === 100;

    if (isSimpleListRequest) {
      const cached = regionsCache.get('all');
      if (cached) {
        return jsonResponse(cached);
      }
    }

    const where: Record<string, unknown> = { isActive: true };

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

    // ── Include inactive filter ──
    if (includeInactive === 'true') {
      delete where.isActive;
    }

    const [regions, total] = await Promise.all([
      db.region.findMany({
        where,
        include: {
          neighborhoods: {
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
          },
        },
        skip,
        take,
        orderBy: { sortOrder: 'asc' },
      }),
      db.region.count({ where }),
    ]);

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
      if (!body.name || body.name.trim() === '') {
        return errorResponse('نام منطقه الزامی است', 400);
      }

      // C13 FIX: String length validation
      const strErr = validateStringLength('نام منطقه', body.name, 100)
        || validateStringLength('شهر', body.city, 50);
      if (strErr) return strErr;

      const city = body.city || 'اصفهان';
      const existing = await db.region.findFirst({ where: { city, name: body.name } });
      if (existing) return errorResponse('منطقه با این نام در این شهر قبلا ثبت شده', 409);

      const region = await db.region.create({
        data: {
          name: body.name,
          city: city,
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
      if (!body.name || body.name.trim() === '') return errorResponse('نام محله الزامی است', 400);
      if (!body.regionId) return errorResponse('شناسه منطقه الزامی است', 400);

      // C13 FIX: String length validation
      const strErr = validateStringLength('نام محله', body.name, 100)
        || validateStringLength('زیرمحله', body.subNeighborhood, 100);
      if (strErr) return strErr;

      const region = await db.region.findUnique({ where: { id: body.regionId } });
      if (!region) return errorResponse('منطقه پیدا نشد', 404);

      const existing = await db.neighborhood.findFirst({
        where: { name: body.name, regionId: body.regionId },
      });
      if (existing) return errorResponse('محله با این نام در این منطقه قبلا ثبت شده', 409);

      const neighborhood = await db.neighborhood.create({
        data: {
          name: body.name,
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

      // ── Trim and validate name — reject whitespace-only names ──
      const trimmedName = body.name?.trim();
      if (trimmedName && trimmedName !== existing.name) {
        const nameStrErr = validateStringLength('نام منطقه', trimmedName, 100);
        if (nameStrErr) return nameStrErr;
        const city = body.city || existing.city;
        const duplicate = await db.region.findFirst({ where: { city, name: trimmedName, id: { not: body.id } } });
        if (duplicate) return errorResponse('منطقه با این نام در این شهر قبلا ثبت شده', 409);
      }

      const updated = await db.region.update({
        where: { id: body.id },
        data: {
          name: trimmedName || existing.name,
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

      const updated = await db.neighborhood.update({
        where: { id: body.id },
        data: {
          name: body.name?.trim() || existing.name,
          subNeighborhood: body.subNeighborhood !== undefined ? body.subNeighborhood : existing.subNeighborhood,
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
