import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requireAuth,
  requirePermission,
  getUserId,
  getUserRole,
  AUDIT_ACTIONS,
  createAuditLog,
  getBooleanFilter,
  getPaginationParams,
  getOrderBy,
  paginatedResponse,
  getSearchParams,
  serializeBigInt,
  createWithCode,
  parseBigIntFilter,
  JsonParseError,
  parseRequestBody,
  validateEnum,
  validatePhone,
  validateStringLength,
  validateRange,
  safeParseInt,
  getIranToday,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { encryptCustomerFields, decryptCustomerFields } from '@/lib/field-encryption';
import { hashField } from '@/lib/encryption';
const log = createLogger('Customers');

export async function GET(request: NextRequest) {
  try {
    // ── FIX 1: Auth + permission check ──
    const authResult = await requirePermission(request, 'CUSTOMER_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // ── FIX 4: Boolean filter using getBooleanFilter ──
    const isDeleted = getBooleanFilter(params, 'isDeleted');
    const includeInactive = getBooleanFilter(params, 'includeInactive');

    // Build filter conditions
    const where: Record<string, unknown> = {};

    // If explicitly asking for deleted items (archive)
    if (isDeleted === true) {
      where.deletedAt = { not: null };
    } else if (isDeleted === false || isDeleted === undefined) {
      // Default: exclude deleted; isDeleted=false explicitly means "not deleted"
      where.deletedAt = null;
    }

    // If not including inactive, filter active only
    if (!includeInactive && !isDeleted) {
      where.isActive = true;
    }

    // ── FIX 10: Consultant/Viewer scope — only see own customers ──
    // (e132202 FIX: kept as a separate `roleScope` object so the search block
    //  below can combine it with AND instead of being overwritten by it)
    const roleScope = (role === 'CONSULTANT' || role === 'VIEWER') ? { OR: [{createdById: userId}, {divarInfo: {consultantId: userId}}, {internalInfo: {consultantId: userId}}] } : null;

    // ── FIX 8 + FIX 13: Source filter & search + source interaction ──
    // When both search (OR conditions) and source (relation filter) are present,
    // combine them with AND instead of letting Prisma merge OR at top level.
    const source = params.get('source');
    if (source) {
      where.source = { source };
    }

    const search = params.get('search');
    const searchBy = params.get('searchBy') || 'all'; // 'code' | 'name' | 'phone' | 'all'
    if (search) {
      // Build search conditions based on searchBy parameter
      let searchOrConditions: Record<string, unknown>[];
      if (searchBy === 'code') {
        searchOrConditions = [
          { code: { contains: search } },
        ];
      } else if (searchBy === 'name') {
        searchOrConditions = [
          { fullName: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
        ];
      } else if (searchBy === 'phone') {
        // Phone fields are encrypted — search by phoneHash for exact match
        const normalizedSearch = search.replace(/\D/g, '');
        const searchHash = hashField(normalizedSearch);
        searchOrConditions = [
          { phoneHash: searchHash },
        ];
      } else {
        // 'all' — search across searchable fields
        // NOTE: phonePrimary/phoneSecondary are encrypted and cannot be searched with contains.
        // If the search query looks like a phone number (all digits, length > 8), also search by phoneHash.
        // C7 FIX: nationalId is now encrypted — use nationalIdHash for exact match
        // when the search looks like a national ID (all digits, length 10 for Iran)
        searchOrConditions = [
          { fullName: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { code: { contains: search } },
        ];
        const normalizedSearch = search.replace(/\D/g, '');
        // Phone search: if looks like a phone number (digits, length > 8)
        if (normalizedSearch.length > 8 && /^\d+$/.test(normalizedSearch)) {
          searchOrConditions.push({ phoneHash: hashField(normalizedSearch) });
        }
        // National ID search: if looks like an Iranian national ID (exactly 10 digits)
        if (normalizedSearch.length === 10 && /^\d{10}$/.test(normalizedSearch)) {
          searchOrConditions.push({ nationalIdHash: hashField(normalizedSearch) });
        }
      }
      const searchConditions = { OR: searchOrConditions };

      if (source) {
        // Both search AND source present: combine with AND
        // Remove the top-level source since we're rebuilding the filter
        delete where.source;
        where.AND = [searchConditions, { source: { source } }];
      } else if (roleScope) {
        // e132202 FIX: search must NOT overwrite the consultant role scope —
        // combine role scope + search with AND so scoped users can't see all rows
        where.AND = [roleScope, searchConditions];
      } else {
        // Only search: use OR directly
        where.OR = searchConditions.OR;
      }
    } else if (roleScope) {
      // No search: apply role scope directly
      where.AND = [roleScope];
    }

    // Region filter
    const regionId = params.get('regionId');
    if (regionId) {
      where.regionId = regionId;
    }

    // Role filter
    const roleFilter = params.get('role');
    if (roleFilter) {
      where.roles = { some: { role: roleFilter } };
    }

    // Tag filter
    const tag = params.get('tag');
    if (tag) {
      where.tags = { some: { tag } };
    }

    // Importance filter
    const importance = params.get('importance');
    if (importance) {
      const val = safeParseInt(importance);
      if (val !== undefined) where.importance = val;
    }

    // Cooperation status filter
    const cooperationStatus = params.get('cooperationStatus');
    if (cooperationStatus) {
      where.cooperationStatus = cooperationStatus;
    }

    // Follow-up filter (customers needing follow-up today/overdue)
    // ── M4 FIX: Use Iran timezone for date boundary checks ──
    const followUpFilter = params.get('followUp');
    if (followUpFilter === 'today') {
      const { today, tomorrow } = getIranToday();
      where.nextFollowUpDate = { gte: today, lt: tomorrow };
    } else if (followUpFilter === 'overdue') {
      const { today } = getIranToday();
      where.nextFollowUpDate = { lt: today };
    }

    // ── FIX 4: divarUncontacted boolean filter ──
    const divarUncontacted = getBooleanFilter(params, 'divarUncontacted');
    if (divarUncontacted === true) {
      where.divarInfo = { contacted: false };
    }

    // ── Advanced attribute filters (via the customer's active requirements) ──
    // Semantics: customer matches when AT LEAST ONE active requirement satisfies ALL given criteria
    const buildRange = (minVal: number | undefined, maxVal: number | undefined): Record<string, unknown> | undefined => {
      if (minVal === undefined && maxVal === undefined) return undefined;
      const r: Record<string, unknown> = {};
      if (minVal !== undefined) r.gte = minVal;
      if (maxVal !== undefined) r.lte = maxVal;
      return r;
    };
    const reqWhere: Record<string, unknown> = { deletedAt: null, isActive: true };

    const reqDirection = params.get('reqDirection');
    if (reqDirection) reqWhere.preferredDirections = { contains: reqDirection };

    const reqMinYear = safeParseInt(params.get('reqMinYearBuilt'));
    if (reqMinYear !== undefined) reqWhere.maxYearBuilt = { gte: reqMinYear };
    const reqMaxYear = safeParseInt(params.get('reqMaxYearBuilt'));
    if (reqMaxYear !== undefined) reqWhere.minYearBuilt = { lte: reqMaxYear };

    const reqMinFloor = safeParseInt(params.get('reqMinFloor'));
    if (reqMinFloor !== undefined) reqWhere.maxFloor = { gte: reqMinFloor };
    const reqMaxFloor = safeParseInt(params.get('reqMaxFloor'));
    if (reqMaxFloor !== undefined) reqWhere.minFloor = { lte: reqMaxFloor };

    const reqMinUnits = safeParseInt(params.get('reqMinUnitsPerFloor'));
    if (reqMinUnits !== undefined) reqWhere.maxUnitsPerFloor = { gte: reqMinUnits };
    const reqMaxUnits = safeParseInt(params.get('reqMaxUnitsPerFloor'));
    if (reqMaxUnits !== undefined) reqWhere.minUnitsPerFloor = { lte: reqMaxUnits };

    if (getBooleanFilter(params, 'reqStorageRequired') === true) reqWhere.storageRequired = true;
    const reqMinStorageCount = safeParseInt(params.get('reqMinStorageCount'));
    if (reqMinStorageCount !== undefined) reqWhere.minStorageCount = { gte: reqMinStorageCount };
    const reqMinStorageArea = safeParseInt(params.get('reqMinStorageArea'));
    if (reqMinStorageArea !== undefined) reqWhere.maxStorageArea = { gte: reqMinStorageArea };
    const reqMaxStorageArea = safeParseInt(params.get('reqMaxStorageArea'));
    if (reqMaxStorageArea !== undefined) reqWhere.minStorageArea = { lte: reqMaxStorageArea };

    if (getBooleanFilter(params, 'reqBalconyRequired') === true) reqWhere.balconyRequired = true;
    const reqMinBalconyArea = safeParseInt(params.get('reqMinBalconyArea'));
    if (reqMinBalconyArea !== undefined) reqWhere.maxBalconyArea = { gte: reqMinBalconyArea };
    const reqMaxBalconyArea = safeParseInt(params.get('reqMaxBalconyArea'));
    if (reqMaxBalconyArea !== undefined) reqWhere.minBalconyArea = { lte: reqMaxBalconyArea };

    const reqBathroomType = params.get('reqBathroomType');
    if (reqBathroomType) reqWhere.bathroomType = reqBathroomType;

    const reqFloorTypeRaw = params.get('reqFloorType');
    if (reqFloorTypeRaw) {
      if (reqFloorTypeRaw.startsWith('OTHER:')) {
        const custom = reqFloorTypeRaw.slice(6).trim();
        if (custom) reqWhere.floorType = { contains: custom };
      } else {
        reqWhere.floorType = reqFloorTypeRaw;
      }
    }

    if (getBooleanFilter(params, 'reqRenovatedRequired') === true) reqWhere.renovatedRequired = true;

    const reqMinPassage = safeParseInt(params.get('reqMinPassageWidth'));
    if (reqMinPassage !== undefined) reqWhere.maxPassageWidth = { gte: reqMinPassage };
    const reqMaxPassage = safeParseInt(params.get('reqMaxPassageWidth'));
    if (reqMaxPassage !== undefined) reqWhere.minPassageWidth = { lte: reqMaxPassage };

    if (Object.keys(reqWhere).length > 2) {
      where.requirements = { some: reqWhere };
    }

    const [customers, total] = await Promise.all([
      db.customer.findMany({
        where,
        skip,
        take,
        include: {
          region: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          roles: true,
          tags: true,
          source: true,
          divarInfo: true,
          internalInfo: true,
        },
        orderBy: getOrderBy(request),
      }),
      db.customer.count({ where }),
    ]);

    // Decrypt sensitive fields before sending to client
    const decryptedCustomers = customers.map((c) => decryptCustomerFields(c));

    return jsonResponse(paginatedResponse(decryptedCustomers, total, page, pageSize));
  } catch (error) {
    log.error('Customers GET error:', error);
    return errorResponse(ERRORS.CUSTOMER_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    // ── FIX 1: Auth + permission check ──
    const authResult = await requirePermission(request, 'CUSTOMER_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('منبع مشتری', body.source, 'customerSource');
    if (enumErr) return enumErr;
    if (body.roles && Array.isArray(body.roles)) {
      for (const r of body.roles) {
        const roleVal = (typeof r === 'string' ? r : r.role)?.trim();
        // نقش‌های استاندارد و دستی (سفارشی) هر دو مجازند — فقط خالی/طولانی بودن بررسی می‌شود
        if (!roleVal) return errorResponse('نقش مشتری نمی‌تواند خالی باشد', 400);
        if (roleVal.length > 50) return errorResponse('نقش مشتری حداکثر ۵۰ کاراکتر می‌تواند باشد', 400);
      }
    }

    // ── FIX 12: Required field validation ──
    if (!body.firstName || typeof body.firstName !== 'string' || body.firstName.trim() === '') {
      return errorResponse('نام (firstName) الزامی است', 400);
    }
    if (!body.phonePrimary || typeof body.phonePrimary !== 'string' || body.phonePrimary.trim() === '') {
      return errorResponse('شماره تلفن اصلی (phonePrimary) الزامی است', 400);
    }

    // ── L4 FIX: Phone number format validation ──
    const phoneErr = validatePhone('تلفن اصلی', body.phonePrimary);
    if (phoneErr) return phoneErr;
    if (body.phoneSecondary) {
      const phoneErr2 = validatePhone('تلفن دوم', body.phoneSecondary);
      if (phoneErr2) return phoneErr2;
    }

    // ── L5 FIX: String length validation ──
    const strErr =
      validateStringLength('نام', body.firstName, 50) ||
      validateStringLength('نام خانوادگی', body.lastName, 50) ||
      validateStringLength('آدرس', body.address, 500) ||
      validateStringLength('توضیحات', body.description, 2000);
    if (strErr) return strErr;

    // ── L6 FIX: Numeric range validation ──
    const rangeErr = validateRange('اهمیت', body.importance, 0, 5);
    if (rangeErr) return rangeErr;

    // Duplicate phone check — use phoneHash since phonePrimary is encrypted
    if (body.phonePrimary) {
      const normalized = body.phonePrimary.replace(/\D/g, '');
      const phoneHash = hashField(normalized);
      const existing = await db.customer.findFirst({
        where: { phoneHash, deletedAt: null },
      });
      if (existing) {
        // ── L1 FIX: Only return ID and code, not full PII ──
        return jsonResponse({
          warning: true,
          message: 'شماره تلفن تکراری',
          existingCustomerId: existing.id,
          existingCustomerCode: existing.code,
        }, 409);
      }
    }

    // ── H3+H4 FIX: Atomic creation with code retry + transaction for all secondary creates ──
    const fullName = `${body.firstName || ''} ${body.lastName || ''}`.trim();

    // Encrypt sensitive fields before saving
    const encryptedBody = encryptCustomerFields(body);

    const customer = await createWithCode('C-', 'customer', async (code) => {
      return await db.$transaction(async (tx) => {
        const cust = await tx.customer.create({
          data: {
            code,
            firstName: body.firstName || '',
            lastName: body.lastName || '',
            fullName: fullName || code,
            phonePrimary: encryptedBody.phonePrimary || '',
            phoneSecondary: encryptedBody.phoneSecondary || null,
            phoneHash: encryptedBody.phoneHash || null,
            phoneFixed: body.phoneFixed || null,
            nationalId: encryptedBody.nationalId || null,
            nationalIdHash: encryptedBody.nationalIdHash || null,
            address: body.address || null,
            regionId: body.regionId || null,
            birthDate: body.birthDate || null,
            gender: body.gender || null,
            description: body.description || null,
            importance: body.importance || 0,
            cooperationStatus: body.cooperationStatus || null,
            nextFollowUpDate: body.nextFollowUpDate ? new Date(body.nextFollowUpDate) : null,
            createdById: userId,
          },
        });

        // ── H4: Secondary creates now inside transaction (atomic) ──
        // Create source record
        if (body.source) {
          await tx.customerSourceRecord.create({
            data: {
              customerId: cust.id,
              source: body.source,
            },
          });
        }

        // Create roles
        if (body.roles && Array.isArray(body.roles) && body.roles.length > 0) {
          await tx.customerRole.createMany({
            data: body.roles.map((roleItem: string) => ({
              customerId: cust.id,
              role: roleItem,
            })),
          });
        }

        // Create tags
        if (body.tags && Array.isArray(body.tags) && body.tags.length > 0) {
          await tx.customerTag.createMany({
            data: body.tags.map((tagItem: string) => ({
              customerId: cust.id,
              tag: tagItem,
            })),
          });
        }

        // Create divar info if source is DIVAR
        if (body.source === 'DIVAR' && body.divarInfo) {
          await tx.divarCustomerInfo.create({
            data: {
              customerId: cust.id,
              divarAdCode: body.divarInfo.divarAdCode || null,
              divarAdLink: body.divarInfo.divarAdLink || null,
              divarAdTitle: body.divarInfo.divarAdTitle || null,
              divarViewDate: body.divarInfo.divarViewDate || null,
              entryDate: body.divarInfo.entryDate || null,
              contacted: body.divarInfo.contacted || false,
              smsSent: body.divarInfo.smsSent || false,
              firstContactMethod: body.divarInfo.firstContactMethod || null,
              cooperationOffered: body.divarInfo.cooperationOffered || false,
              cooperationResult: body.divarInfo.cooperationResult || null,
              cooperationType: body.divarInfo.cooperationType || null,
              conversationResult: body.divarInfo.conversationResult || null,
              nextFollowUpDate: body.divarInfo.nextFollowUpDate || null,
            },
          });
        }

        // Create internal info if source is IN_PERSON
        if (body.source === 'IN_PERSON' && body.internalInfo) {
          await tx.internalCustomerInfo.create({
            data: {
              customerId: cust.id,
              visitReason: body.internalInfo.visitReason || null,
              visitResult: body.internalInfo.visitResult || null,
              visitDate: body.internalInfo.visitDate || null,
            },
          });
        }

        return cust;
      });
    });

    // Fetch the complete customer with relations
    const completeCustomer = await db.customer.findUnique({
      where: { id: customer.id },
      include: {
        region: true,
        createdBy: { select: { id: true, name: true, email: true } },
        roles: true,
        tags: true,
        source: true,
        divarInfo: true,
        internalInfo: true,
      },
    });

    // ── FIX 2: Use createAuditLog with AUDIT_ACTIONS ──
    // ── FIX 3: Use userId from session for audit log ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_CUSTOMER,
      entityType: 'Customer',
      entityId: customer.id,
      oldValue: null,
      newValue: JSON.stringify(serializeBigInt(body)),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Decrypt sensitive fields before sending to client
    const decryptedCustomer = decryptCustomerFields(completeCustomer);

    return jsonResponse(decryptedCustomer, 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Customers POST error:', error);
    return errorResponse('خطا در ایجاد مشتری جدید', 500);
  }
}
