import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, getBooleanFilter, getPaginationParams, getOrderBy, getSearchParams, paginatedResponse, parseBigIntFilter, safeParseInt, createWithCode, jsonResponse, errorResponse, JsonParseError, parseRequestBody, validateEnum, validateActiveFK, toDateOrNull } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { calculateMatchScore } from '@/lib/match-scoring';
import { encryptPropertyFields, decryptPropertyFields, decryptRelatedEntities } from '@/lib/field-encryption';
import { sanitizeCustomFieldValue } from '@/lib/custom-fields';
const log = createLogger('Properties');

export async function GET(request: NextRequest) {
  try {
    // ── AUTH ──
    const authResult = await requirePermission(request, 'PROPERTY_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // Build filter conditions
    const isDeleted = getBooleanFilter(params, 'isDeleted') ?? false;
    const includeInactive = getBooleanFilter(params, 'includeInactive') ?? false;
    const where: Record<string, unknown> = {};

    // If explicitly asking for deleted items (archive)
    if (isDeleted) {
      where.deletedAt = { not: null };
    } else {
      where.deletedAt = null;
    }

    // If not including inactive, filter active only
    if (!includeInactive && !isDeleted) {
      where.isActive = true;
    }

    // ── CONSULTANT/VIEWER SCOPE ──
    if (role === 'CONSULTANT' || role === 'VIEWER') {
      where.consultantId = userId;
    } else {
      // Only allow consultantId filter for roles with full visibility
      const consultantId = params.get('consultantId');
      if (consultantId) {
        where.consultantId = consultantId;
      }
    }

    // Landlord filter
    const landlordId = params.get('landlordId');
    if (landlordId) {
      where.landlordId = landlordId;
    }

    // Source filter
    const source = params.get('source');
    if (source) {
      where.source = source;
    }

    // Listing type filter
    const listingType = params.get('listingType');
    if (listingType) {
      where.listingType = listingType;
    }

    // Region filter
    const regionId = params.get('regionId');
    if (regionId) {
      where.regionId = regionId;
    }

    // Neighborhood filter
    const neighborhoodId = params.get('neighborhoodId');
    if (neighborhoodId) {
      where.neighborhoodId = neighborhoodId;
    }

    // Property type filter
    const propertyType = params.get('propertyType');
    if (propertyType) {
      where.propertyType = propertyType;
    }

    // Search query — prioritize code-based search for targeted/purposeful results
    // When user types a number like "18", we also search for "P-00018" (padded code format)
    // When user types "P-00018" or "00018", we search directly
    const search = params.get('search');
    const searchConditions = search ? (() => {
      // Convert Persian digits to standard digits for code matching
      const normalizedSearch = search
        .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());

      // If the search is purely numeric (e.g., "18"), also match the P-padded format "P-00018"
      const isNumericOnly = /^[\d]+$/.test(normalizedSearch);
      const paddedCode = isNumericOnly ? `P-${normalizedSearch.padStart(5, '0')}` : null;

      const conditions: Record<string, unknown>[] = [
        { code: { contains: normalizedSearch } },    // Direct code match: "P-00018", "00018", "18"
        { title: { contains: search } },             // Title match (for non-code searches)
      ];

      // If purely numeric, add the padded code format too for precise matching
      if (paddedCode) {
        conditions.push({ code: { contains: paddedCode } });
      }

      return conditions;
    })() : null;

    // ── C3 FIX: STATUS FILTER — combine search + status properly ──
    // When status is provided WITH listingType, filter on the specific info type.
    // When status is provided WITHOUT listingType, use OR to match BOTH rental and sale.
    // When BOTH search AND status exist, combine with AND (search OR) AND (status OR)
    const status = params.get('status');
    const statusConditions = status ? (
      listingType === 'rental'
        ? [{ rentalInfo: { fileStatus: status } }]
        : listingType === 'sale'
          ? [{ saleInfo: { fileStatus: status } }]
          : [
              { rentalInfo: { fileStatus: status } },
              { saleInfo: { fileStatus: status } },
            ]
    ) : null;

    // ── Combine search + status correctly ──
    if (searchConditions && statusConditions) {
      // Both present: AND of (search OR) AND (status OR)
      where.AND = [
        { OR: searchConditions },
        { OR: statusConditions },
      ];
    } else if (searchConditions) {
      // Only search
      where.OR = searchConditions;
    } else if (statusConditions) {
      // Only status
      if (listingType === 'rental') {
        where.rentalInfo = { ...(where.rentalInfo as Record<string, unknown> || {}), fileStatus: status };
      } else if (listingType === 'sale') {
        where.saleInfo = { ...(where.saleInfo as Record<string, unknown> || {}), fileStatus: status };
      } else {
        where.OR = statusConditions;
      }
    }

    // Bedroom filter — safeParseInt: invalid input is skipped, never NaN (500)
    const bedrooms = safeParseInt(params.get('bedrooms'));
    if (bedrooms !== undefined) {
      where.bedrooms = bedrooms;
    }

    // Floor filter
    const floor = safeParseInt(params.get('floor'));
    if (floor !== undefined) {
      where.floor = floor;
    }

    // Direction filter
    const direction = params.get('direction');
    if (direction) {
      where.direction = direction;
    }

    // Year built filter — safeParseInt: invalid input is skipped
    const minYearBuilt = safeParseInt(params.get('minYearBuilt'));
    const maxYearBuilt = safeParseInt(params.get('maxYearBuilt'));
    if (minYearBuilt !== undefined || maxYearBuilt !== undefined) {
      const yearFilter: Record<string, unknown> = {};
      if (minYearBuilt !== undefined) yearFilter.gte = minYearBuilt;
      if (maxYearBuilt !== undefined) yearFilter.lte = maxYearBuilt;
      where.yearBuilt = yearFilter;
    }

    // Area filter
    const minArea = safeParseInt(params.get('minArea'));
    const maxArea = safeParseInt(params.get('maxArea'));
    if (minArea !== undefined || maxArea !== undefined) {
      const areaFilter: Record<string, unknown> = {};
      if (minArea !== undefined) areaFilter.gte = minArea;
      if (maxArea !== undefined) areaFilter.lte = maxArea;
      where.buildingArea = areaFilter;
    }

    // Boolean feature filters
    if (getBooleanFilter(params, 'hasParking') === true) where.hasParking = true;
    if (getBooleanFilter(params, 'hasElevator') === true) where.hasElevator = true;
    if (getBooleanFilter(params, 'hasStorage') === true) where.hasStorage = true;
    if (getBooleanFilter(params, 'hasBalcony') === true) where.hasBalcony = true;

    // ── Advanced attribute filters (storage / floor / units / terrace / flooring / renovation / passage) ──
    // andExtra: conditions that must AND with search-OR (never mix into where.OR!)
    const andExtra: Record<string, unknown>[] = [];
    const buildRange = (minVal: number | undefined, maxVal: number | undefined): Record<string, unknown> | undefined => {
      if (minVal === undefined && maxVal === undefined) return undefined;
      const r: Record<string, unknown> = {};
      if (minVal !== undefined) r.gte = minVal;
      if (maxVal !== undefined) r.lte = maxVal;
      return r;
    };

    // Floor range (طبقه: از / تا)
    const floorRange = buildRange(safeParseInt(params.get('minFloor')), safeParseInt(params.get('maxFloor')));
    if (floorRange) where.floor = floorRange;

    // Units per floor range (چند واحدی: از / تا)
    const unitsRange = buildRange(safeParseInt(params.get('minUnitsPerFloor')), safeParseInt(params.get('maxUnitsPerFloor')));
    if (unitsRange) where.unitsPerFloor = unitsRange;

    // Storage count range (تعداد انباری: از / تا)
    const storageCountRange = buildRange(safeParseInt(params.get('minStorageCount')), safeParseInt(params.get('maxStorageCount')));
    if (storageCountRange) where.storageCount = storageCountRange;

    // Storage area range (متراژ انباری: از / تا)
    const storageAreaRange = buildRange(safeParseInt(params.get('minStorageArea')), safeParseInt(params.get('maxStorageArea')));
    if (storageAreaRange) where.storageArea = storageAreaRange;

    // Balcony (تراس) area range
    const balconyAreaRange = buildRange(safeParseInt(params.get('minBalconyArea')), safeParseInt(params.get('maxBalconyArea')));
    if (balconyAreaRange) where.balconyArea = balconyAreaRange;

    // Passage width (معبر) range in meters — numeric mirror field
    const passageRange = buildRange(safeParseInt(params.get('minPassageWidth')), safeParseInt(params.get('maxPassageWidth')));
    if (passageRange) where.passageWidthMeters = passageRange;

    // Bathroom/service type (سرویس): WESTERN / IRANIAN / BOTH / OTHER
    // Matches both data styles: bathroomType string flag OR the has*Toilet booleans (OR scoped, then ANDed with search)
    const bathroomType = params.get('bathroomType');
    if (bathroomType) {
      if (bathroomType === 'WESTERN') {
        andExtra.push({ OR: [{ bathroomType: 'WESTERN' }, { hasWesternToilet: true }] });
      } else if (bathroomType === 'IRANIAN') {
        andExtra.push({ OR: [{ bathroomType: 'IRANIAN' }, { hasIranianToilet: true }] });
      } else if (bathroomType === 'BOTH') {
        andExtra.push({ OR: [{ bathroomType: 'BOTH' }, { AND: [{ hasWesternToilet: true }, { hasIranianToilet: true }] }] });
      } else {
        where.bathroomType = bathroomType;
      }
    }

    // Floor type (جنس کف): exact key, or free-text via "OTHER:<text>" prefix (contains match)
    const floorTypeRaw = params.get('floorType');
    if (floorTypeRaw) {
      if (floorTypeRaw.startsWith('OTHER:')) {
        const custom = floorTypeRaw.slice(6).trim();
        if (custom) {
          andExtra.push({ OR: [{ floorType: { contains: custom } }, { floorType: 'OTHER' }] });
        }
      } else {
        where.floorType = floorTypeRaw;
      }
    }

    // Renovated (بازسازی شده): 'true' | 'false'
    const isRenovatedParam = params.get('isRenovated');
    if (isRenovatedParam === 'true') where.isRenovated = true;
    else if (isRenovatedParam === 'false') where.isRenovated = false;

    // Merge andExtra into where.AND (composes correctly with search-OR)
    if (andExtra.length > 0) {
      where.AND = [...((where.AND as Record<string, unknown>[]) || []), ...andExtra];
    }

    // ── BigInt FILTER FIX ──
    // Use parseBigIntFilter — returns undefined for invalid input, so filter is skipped entirely
    const minMortgage = parseBigIntFilter(params.get('minMortgage'));
    const maxMortgage = parseBigIntFilter(params.get('maxMortgage'));
    const minRent = parseBigIntFilter(params.get('minRent'));
    const maxRent = parseBigIntFilter(params.get('maxRent'));
    const minTotalPrice = parseBigIntFilter(params.get('minTotalPrice'));
    const maxTotalPrice = parseBigIntFilter(params.get('maxTotalPrice'));

    if (minMortgage || maxMortgage || minRent || maxRent) {
      const rentalFilter: Record<string, unknown> = {};
      const mortgageFilter: Record<string, unknown> = {};
      const rentFilter: Record<string, unknown> = {};
      if (minMortgage) mortgageFilter.gte = minMortgage;
      if (maxMortgage) mortgageFilter.lte = maxMortgage;
      if (minRent) rentFilter.gte = minRent;
      if (maxRent) rentFilter.lte = maxRent;
      if (Object.keys(mortgageFilter).length > 0) rentalFilter.mortgageAmount = mortgageFilter;
      if (Object.keys(rentFilter).length > 0) rentalFilter.rentAmount = rentFilter;
      where.rentalInfo = Object.keys(where.rentalInfo || {}).length > 0
        ? { ...((where.rentalInfo as Record<string, unknown>) || {}), ...rentalFilter }
        : rentalFilter;
    }

    if (minTotalPrice || maxTotalPrice) {
      const saleFilter: Record<string, unknown> = {};
      const priceFilter: Record<string, unknown> = {};
      if (minTotalPrice) priceFilter.gte = minTotalPrice;
      if (maxTotalPrice) priceFilter.lte = maxTotalPrice;
      if (Object.keys(priceFilter).length > 0) saleFilter.totalPrice = priceFilter;
      where.saleInfo = Object.keys(where.saleInfo || {}).length > 0
        ? { ...((where.saleInfo as Record<string, unknown>) || {}), ...saleFilter }
        : saleFilter;
    }

    // ── EVACUATION DATE RANGE FILTER (بازه تاریخ تخلیه) ──
    // "Which properties will be vacated between date A and date B?" — matches
    // properties whose evacuationDate falls within [evacFrom, evacTo].
    // Dates arrive as ISO "YYYY-MM-DD" from the Jalali date pickers.
    const evacFromRaw = params.get('evacFrom');
    const evacToRaw = params.get('evacTo');
    if (evacFromRaw || evacToRaw) {
      const evacFilter: Record<string, unknown> = {};
      const fromDate = toDateOrNull(evacFromRaw);
      const toDate = toDateOrNull(evacToRaw);
      if (fromDate) evacFilter.gte = fromDate; // start of that day (00:00)
      if (toDate) {
        toDate.setHours(23, 59, 59, 999); // include the whole "to" day
        evacFilter.lte = toDate;
      }
      if (Object.keys(evacFilter).length > 0) {
        if (listingType === 'sale') {
          where.saleInfo = Object.keys(where.saleInfo || {}).length > 0
            ? { ...((where.saleInfo as Record<string, unknown>) || {}), evacuationDate: evacFilter }
            : { evacuationDate: evacFilter };
        } else if (listingType === 'rental') {
          where.rentalInfo = Object.keys(where.rentalInfo || {}).length > 0
            ? { ...((where.rentalInfo as Record<string, unknown>) || {}), evacuationDate: evacFilter }
            : { evacuationDate: evacFilter };
        } else {
          // No listingType specified — match either relation (andExtra is already
          // merged above, so compose directly into where.AND)
          where.AND = [...((where.AND as Record<string, unknown>[]) || []), { OR: [{ rentalInfo: { evacuationDate: evacFilter } }, { saleInfo: { evacuationDate: evacFilter } }] }];
        }
      }
    }

    // ── SORT: Handle relation-level sort for mortgageAmount/rentAmount/totalPrice ──
    const rawOrderBy = getOrderBy(request);
    const sortField = Object.keys(rawOrderBy)[0];
    const sortOrder = rawOrderBy[sortField] as string;
    let orderBy: Record<string, unknown>;
    if (sortField === 'mortgageAmount' || sortField === 'rentAmount') {
      orderBy = { rentalInfo: { [sortField]: sortOrder } };
    } else if (sortField === 'totalPrice' || sortField === 'pricePerSqm') {
      orderBy = { saleInfo: { [sortField]: sortOrder } };
    } else {
      orderBy = rawOrderBy;
    }

    const [properties, total] = await Promise.all([
      db.property.findMany({
        where,
        skip,
        take,
        include: {
          region: { select: { id: true, name: true } },
          neighborhood: { select: { id: true, name: true } },
          landlord: { select: { id: true, fullName: true, phonePrimary: true } },
          consultant: { select: { id: true, name: true } },
          rentalInfo: true,
          saleInfo: true,
        },
        orderBy,
      }),
      db.property.count({ where }),
    ]);

    // Decrypt sensitive fields before sending to client
    const decryptedProperties = properties.map((p) => decryptPropertyFields(p));

    return jsonResponse(paginatedResponse(decryptRelatedEntities(decryptedProperties), total, page, pageSize));
  } catch (error) {
    log.error('Properties GET error:', error);
    return errorResponse(ERRORS.PROPERTY_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    // ── AUTH ──
    const authResult = await requirePermission(request, 'PROPERTY_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    // ── REQUIRED FIELDS VALIDATION ──
    if (!body.title) {
      return errorResponse('عنوان ملک الزامی است', 400);
    }
    if (!body.propertyType) {
      return errorResponse('نوع ملک الزامی است', 400);
    }
    if (!body.regionId) {
      return errorResponse('منطقه ملک الزامی است', 400);
    }
    if (!body.listingType) {
      return errorResponse('نوع آگهی (اجاره/فروش) الزامی است', 400);
    }

    // ── H6 FIX: Enum validation ──
    const enumErr = validateEnum('نوع ملک', body.propertyType, 'propertyType')
      || validateEnum('نوع آگهی', body.listingType, 'listingType')
      || validateEnum('جهت', body.direction, 'direction')
      || validateEnum('وضعیت سکونت', body.occupancyStatus, 'occupancyStatus')
      || validateEnum('نوع انتقال اجاره', body.rentalInfo?.transferType, 'rentalTransferType')
      || validateEnum('وضعیت فایل اجاره', body.rentalInfo?.fileStatus, 'rentalFileStatus')
      || validateEnum('وضعیت فایل فروش', body.saleInfo?.fileStatus, 'saleFileStatus')
      || validateEnum('نوع سند', body.saleInfo?.deedType, 'deedType');
    if (enumErr) return enumErr;

        // ── FOREIGN KEY VALIDATION ──
    // Run FK validations concurrently to prevent SQLite single-writer lock contention
    const fkErrors = await Promise.all([
      validateActiveFK(db.region, body.regionId, 'منطقه'),
      body.neighborhoodId ? validateActiveFK(db.neighborhood, body.neighborhoodId, 'محله') : Promise.resolve(null),
      body.landlordId ? validateActiveFK(db.customer, body.landlordId, 'مشتری (موجر)') : Promise.resolve(null),
      body.consultantId ? validateActiveFK(db.user, body.consultantId, 'مشاور') : Promise.resolve(null),
    ]);
    const fkError = fkErrors.find(e => e !== null);
    if (fkError) return fkError;

    // ── H3+H4 FIX: Use createWithCode for retry + transaction for atomic creation ──
    const createdById = userId;
    const consultantId = role === 'CONSULTANT' ? userId : (body.consultantId || null);

    // Encrypt sensitive fields before saving
    const encryptedBody = encryptPropertyFields(body);

    const property = await createWithCode('P-', 'property', async (code) => {
      return await db.$transaction(async (tx) => {
        const prop = await tx.property.create({
          data: {
            code,
            title: body.title,
            propertyType: body.propertyType,
            listingType: body.listingType,
            regionId: body.regionId,
            neighborhoodId: body.neighborhoodId || null,
            address: body.address || null,
            direction: body.direction || null,
            yearBuilt: body.yearBuilt || null,
            buildingFacade: body.buildingFacade || null,
            buildingArea: body.buildingArea || null,
            landArea: body.landArea || null,
            receptionArea: body.receptionArea || null,
            bedrooms: body.bedrooms || null,
            floor: body.floor || null,
            totalFloors: body.totalFloors || null,
            unitsPerFloor: body.unitsPerFloor || null,
            unitNumber: body.unitNumber || null,
            passageWidth: body.passageWidth || null,
            passageWidthMeters: body.passageWidthMeters ?? (body.passageWidth && /^\d+$/.test(String(body.passageWidth).trim()) ? parseInt(String(body.passageWidth).trim(), 10) : null),
            landDimensions: body.landDimensions || null,
            hasBasement: body.hasBasement || false,
            occupancyStatus: body.occupancyStatus || null,
            maxOccupants: body.maxOccupants || null,
            hasParking: body.hasParking || false,
            parkingCount: body.parkingCount || 0,
            hasElevator: body.hasElevator || false,
            hasStorage: body.hasStorage || false,
            storageCount: body.storageCount ?? null,
            storageArea: body.storageArea || null,
            hasBalcony: body.hasBalcony || false,
            balconyArea: body.balconyArea || null,
            hasPhone: body.hasPhone || false,
            utilities: body.utilities || null,
            dishwasherPlace: body.dishwasherPlace || null,
            heatingType: body.heatingType || null,
            coolingType: body.coolingType || null,
            bathroomType: body.bathroomType || null,
            hasIranianToilet: body.hasIranianToilet || false,
            hasWesternToilet: body.hasWesternToilet || false,
            kitchenType: body.kitchenType || null,
            hasCabinet: body.hasCabinet || false,
            hasFaucets: body.hasFaucets || false,
            floorType: body.floorType || null,
            hasCurtain: body.hasCurtain || false,
            hasWallpaper: body.hasWallpaper || false,
            hasWallCloset: body.hasWallCloset || false,
            hasVideoIntercom: body.hasVideoIntercom || false,
            isRenovated: body.isRenovated || false,
            otherFeatures: body.otherFeatures || null,
            // ── Custom manual entries (sanitized + stored as JSON strings) ──
            customAmenities: sanitizeCustomFieldValue('customAmenities', body.customAmenities),
            amenityNotes: sanitizeCustomFieldValue('amenityNotes', body.amenityNotes),
            customSpecs: sanitizeCustomFieldValue('customSpecs', body.customSpecs),
            customFeatures: sanitizeCustomFieldValue('customFeatures', body.customFeatures),
            customFinancials: sanitizeCustomFieldValue('customFinancials', body.customFinancials),
            customRestrictions: sanitizeCustomFieldValue('customRestrictions', body.customRestrictions),
            internalNotes: encryptedBody.internalNotes || null,
            publicDescription: body.publicDescription || null,
            landlordId: body.landlordId || null,
            source: body.source || null,
            divarLink: body.divarLink || null,
            consultantId,
            createdById,
          },
        });

        // ── H4: Rental/sale info creation inside transaction (atomic) ──
        if (body.listingType === 'rental' && body.rentalInfo) {
          await tx.rentalInfo.create({
            data: {
              propertyId: prop.id,
              transferType: body.rentalInfo.transferType || 'MORTGAGE_AND_RENT',
              mortgageAmount: body.rentalInfo.mortgageAmount ? BigInt(body.rentalInfo.mortgageAmount) : BigInt(0),
              rentAmount: body.rentalInfo.rentAmount ? BigInt(body.rentalInfo.rentAmount) : BigInt(0),
              convertible: body.rentalInfo.convertible || false,
              minMortgage: body.rentalInfo.minMortgage ? BigInt(body.rentalInfo.minMortgage) : null,
              maxRent: body.rentalInfo.maxRent ? BigInt(body.rentalInfo.maxRent) : null,
              paymentConditions: body.rentalInfo.paymentConditions || null,
              paymentMethod: body.rentalInfo.paymentMethod || null,
              onlyFamily: body.rentalInfo.onlyFamily || false,
              singlesAllowed: body.rentalInfo.singlesAllowed || false,
              petAllowed: body.rentalInfo.petAllowed || false,
              businessRestriction: body.rentalInfo.businessRestriction || null,
              landlordConditions: body.rentalInfo.landlordConditions || null,
              fileStatus: body.rentalInfo.fileStatus || 'AVAILABLE',
              evacuationDate: toDateOrNull(body.rentalInfo.evacuationDate),
            },
          });
        }

        if (body.listingType === 'sale' && body.saleInfo) {
          await tx.saleInfo.create({
            data: {
              propertyId: prop.id,
              totalPrice: body.saleInfo.totalPrice ? BigInt(body.saleInfo.totalPrice) : BigInt(0),
              pricePerSqm: body.saleInfo.pricePerSqm ? BigInt(body.saleInfo.pricePerSqm) : BigInt(0),
              manualPricePerSqm: body.saleInfo.manualPricePerSqm || false,
              hasLoan: body.saleInfo.hasLoan || false,
              loanAmount: body.saleInfo.loanAmount ? BigInt(body.saleInfo.loanAmount) : null,
              exchangeable: body.saleInfo.exchangeable || false,
              exchangeConditions: body.saleInfo.exchangeConditions || null,
              deedType: body.saleInfo.deedType || null,
              evacuationDate: toDateOrNull(body.saleInfo.evacuationDate),
              occupancyStatus: body.saleInfo.occupancyStatus || null,
              fileStatus: body.saleInfo.fileStatus || 'AVAILABLE',
            },
          });
        }

        return prop;
      });
    });

    // Fetch the complete property with relations
    const completeProperty = await db.property.findUnique({
      where: { id: property.id },
      include: {
        region: true,
        neighborhood: true,
        landlord: true,
        consultant: { select: { id: true, name: true, email: true } },
        rentalInfo: true,
        saleInfo: true,
      },
    });

    // ── AUDIT (using createAuditLog + AUDIT_ACTIONS) ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE_PROPERTY,
      entityType: 'Property',
      entityId: property.id,
      oldValue: null,
      newValue: JSON.stringify(body),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // ── AUTO-MATCH: Fire-and-forget — runs in background after response is sent ──
    // This prevents blocking the HTTP response while matching processes all active requirements.
    // ── M4 FIX: Batch-fetch requirement regions instead of N+1 queries ──
    const runAutoMatch = async () => {
      const activeRequirements = await db.customerRequirement.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          status: { in: ['NEW', 'UNREVIEWED', 'UNDER_REVIEW', 'MATCH_FOUND', 'OPTION_PROPOSED'] },
        },
      });

      // Batch-fetch all requirement regions in one query (instead of N+1)
      const allReqRegions = await db.requirementRegion.findMany({
        where: { requirementId: { in: activeRequirements.map(r => r.id) } },
      });
      const regionLookup = new Map<string, string[]>();
      for (const rr of allReqRegions) {
        const existing = regionLookup.get(rr.requirementId) || [];
        existing.push(rr.regionId);
        regionLookup.set(rr.requirementId, existing);
      }

      // Use interactive transaction — array form not supported in SQLite
      await db.$transaction(async (tx) => {
        for (const req of activeRequirements) {
          if (!req.propertyType || req.propertyType === property.propertyType) {
            const reqRegionIds = regionLookup.get(req.id) || [];
            const matchResult = calculateMatchScore(
              {
                propertyType: property.propertyType,
                listingType: property.listingType,
                regionId: property.regionId,
                buildingArea: property.buildingArea,
                bedrooms: property.bedrooms,
                rentalInfo: completeProperty?.rentalInfo
                  ? {
                      mortgageAmount: completeProperty.rentalInfo.mortgageAmount ?? null,
                      rentAmount: completeProperty.rentalInfo.rentAmount ?? null,
                    }
                  : null,
                saleInfo: completeProperty?.saleInfo
                  ? { totalPrice: completeProperty.saleInfo.totalPrice ?? null }
                  : null,
              },
              {
                requirementType: req.requirementType,
                propertyType: req.propertyType,
                minArea: req.minArea,
                maxArea: req.maxArea,
                minBedrooms: req.minBedrooms,
                maxBedrooms: req.maxBedrooms,
                minBuyBudget: req.minBuyBudget,
                maxBuyBudget: req.maxBuyBudget,
                minMortgage: req.minMortgage,
                maxMortgage: req.maxMortgage,
                minRent: req.minRent,
                maxRent: req.maxRent,
                regionIds: reqRegionIds,
              },
            );

            if (matchResult.score >= 30) {
              await tx.propertyMatch.upsert({
                where: { requirementId_propertyId: { requirementId: req.id, propertyId: property.id } },
                update: {
                  matchScore: matchResult.score,
                  matchedCriteria: JSON.stringify(matchResult.matchedCriteria),
                  unmatchedCriteria: JSON.stringify(matchResult.unmatchedCriteria),
                  matchReason: matchResult.matchReason,
                  status: 'proposed',
                },
                create: {
                  requirementId: req.id,
                  propertyId: property.id,
                  matchScore: matchResult.score,
                  matchedCriteria: JSON.stringify(matchResult.matchedCriteria),
                  unmatchedCriteria: JSON.stringify(matchResult.unmatchedCriteria),
                  matchReason: matchResult.matchReason,
                  status: 'proposed',
                },
              });
            }
          }
        }
      });
    };

    // Fire and forget — don't await; response is sent immediately
    Promise.resolve().then(() => runAutoMatch()).catch((err: unknown) => log.error('Auto-match failed:', err));

    // Decrypt sensitive fields before sending to client
    const decryptedCompleteProperty = decryptPropertyFields(completeProperty);

    return jsonResponse(decryptRelatedEntities(decryptedCompleteProperty), 201);
  } catch (error: any) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    if (error?.code === 'P2003') {
      const field = error.meta?.field_name;
      const fkMessages: Record<string, string> = {
        regionId: 'منطقه مشخص شده وجود ندارد یا نامعتبر است',
        neighborhoodId: 'محله مشخص شده وجود ندارد یا نامعتبر است',
        landlordId: 'مشتری (موجر) مشخص شده وجود ندارد یا نامعتبر است',
        consultantId: 'مشاور مشخص شده وجود ندارد یا نامعتبر است',
      };
      return errorResponse(fkMessages[field] || 'کلید خارجی نامعتبر است', 400);
    }
    log.error('Properties POST error:', error);
    return errorResponse('خطا در ایجاد ملک جدید', 500);
  }
}
