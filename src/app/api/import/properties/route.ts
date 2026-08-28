// ── POST /api/import/properties ──
// Import properties from CSV data.
// Supports: Validation, Duplicate Detection, Error Report, Import Preview
// Body: { data: string, preview?: boolean, skipDuplicates?: boolean }

import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  parseRequestBody,
  serializeBigInt,
  createAuditLog,
  AUDIT_ACTIONS,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import {
  parseCSV,
  PROPERTY_HEADER_MAP,
  mapRow,
  validateRequired,
  type ImportError,
  type ImportResult,
} from '@/lib/csv-import';
import { encryptPropertyFields } from '@/lib/field-encryption';
import { createWithCode, generateBulkCodes } from '@/lib/api-helpers';

const log = createLogger('ImportProperties');

// Valid enum values for property import
const VALID_PROPERTY_TYPES = ['APARTMENT', 'VILLA', 'YARD_HOUSE', 'SHOP', 'COMMERCIAL', 'OFFICE', 'LAND', 'GARDEN', 'OLD_HOUSE', 'STUDIO', 'DUPLEX', 'PENTHOUSE', 'WAREHOUSE', 'COWORKING', 'AGRICULTURAL_LAND', 'RESIDENTIAL_LAND', 'OTHER'];
const VALID_LISTING_TYPES = ['rental', 'sale'];
const VALID_OCCUPANCY = ['EMPTY', 'OWNER_OCCUPIED', 'TENANT_OCCUPIED', 'BEING_EVACUATED', 'UNKNOWN'];
const VALID_DEED_TYPES = ['SINGLE_PAGE_UNIQUE', 'SINGLE_PAGE_NO_UNIQUE', 'BOOKLET', 'SALE_CONTRACT', 'POWER_OF_ATTORNEY', 'PROMISSORY', 'SIX_DANG', 'JOINT', 'OTHER'];

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  try {
    const authResult = await requirePermission(request, 'PROPERTY_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    if (!body.data || typeof body.data !== 'string') {
      return errorResponse('داده CSV الزامی است (data)', 400);
    }

    const isPreview = body.preview === true;
    const skipDuplicates = body.skipDuplicates !== false;

    // Parse CSV
    let parsed;
    try {
      parsed = parseCSV(body.data);
    } catch (e: unknown) {
      return errorResponse(`خطا در پردازش CSV: ${e instanceof Error ? e.message : String(e)}`, 400);
    }

    const { headers, rows } = parsed;

    if (rows.length === 0) {
      return errorResponse('فایل CSV خالی است', 400);
    }

    if (rows.length > 1000) {
      return errorResponse('حداکثر ۱۰۰۰ ردیف در هر بار وارد کردن مجاز است', 400);
    }

    // ── Validation Phase ──
    const errors: ImportError[] = [];
    const validRows: Array<{ mapped: Record<string, string>; rowIndex: number }> = [];
    const duplicateInfo: Array<{ row: number; field: string; value: string; existingId: string; existingCode: string }> = [];

    // Pre-load regions for name lookup
    const regions = await db.region.findMany({ select: { id: true, name: true }, take: 200 });
    const regionMap = new Map(regions.map((r) => [r.name, r.id]));

    // Pre-load neighborhoods
    const neighborhoods = await db.neighborhood.findMany({ select: { id: true, name: true, regionId: true }, take: 500 });

    for (let i = 0; i < rows.length; i++) {
      const mapped = mapRow(rows[i], PROPERTY_HEADER_MAP);
      const rowIndex = i + 1;
      const rowErrors: ImportError[] = [];

      // Required fields
      if (!validateRequired(mapped.title)) {
        rowErrors.push({ row: rowIndex, field: 'title', message: 'عنوان الزامی است', value: mapped.title });
      }
      if (!validateRequired(mapped.propertyType)) {
        rowErrors.push({ row: rowIndex, field: 'propertyType', message: 'نوع ملک الزامی است', value: mapped.propertyType });
      }
      if (!validateRequired(mapped.listingType)) {
        rowErrors.push({ row: rowIndex, field: 'listingType', message: 'نوع لیست الزامی است', value: mapped.listingType });
      }
      if (!validateRequired(mapped.regionName)) {
        rowErrors.push({ row: rowIndex, field: 'regionName', message: 'نام منطقه الزامی است', value: mapped.regionName });
      }

      // Enum validation
      if (mapped.propertyType && !VALID_PROPERTY_TYPES.includes(mapped.propertyType)) {
        rowErrors.push({ row: rowIndex, field: 'propertyType', message: `نوع ملک نامعتبر: ${mapped.propertyType}`, value: mapped.propertyType });
      }
      if (mapped.listingType && !VALID_LISTING_TYPES.includes(mapped.listingType)) {
        rowErrors.push({ row: rowIndex, field: 'listingType', message: `نوع لیست نامعتبر: ${mapped.listingType}`, value: mapped.listingType });
      }
      if (mapped.occupancyStatus && !VALID_OCCUPANCY.includes(mapped.occupancyStatus)) {
        rowErrors.push({ row: rowIndex, field: 'occupancyStatus', message: `وضعیت اشغال نامعتبر: ${mapped.occupancyStatus}`, value: mapped.occupancyStatus });
      }
      if (mapped.deedType && !VALID_DEED_TYPES.includes(mapped.deedType)) {
        rowErrors.push({ row: rowIndex, field: 'deedType', message: `وضعیت سند نامعتبر: ${mapped.deedType}`, value: mapped.deedType });
      }

      // Region name lookup
      if (mapped.regionName && !regionMap.has(mapped.regionName)) {
        rowErrors.push({ row: rowIndex, field: 'regionName', message: `منطقه یافت نشد: ${mapped.regionName}`, value: mapped.regionName });
      }

      // Numeric validation
      if (mapped.buildingArea && isNaN(parseInt(mapped.buildingArea))) {
        rowErrors.push({ row: rowIndex, field: 'buildingArea', message: 'متراژ بنا باید عدد باشد', value: mapped.buildingArea });
      }
      if (mapped.bedrooms && isNaN(parseInt(mapped.bedrooms))) {
        rowErrors.push({ row: rowIndex, field: 'bedrooms', message: 'تعداد اتاق باید عدد باشد', value: mapped.bedrooms });
      }
      if (mapped.floor && isNaN(parseInt(mapped.floor))) {
        rowErrors.push({ row: rowIndex, field: 'floor', message: 'طبقه باید عدد باشد', value: mapped.floor });
      }
      if (mapped.totalPrice && isNaN(parseInt(mapped.totalPrice))) {
        rowErrors.push({ row: rowIndex, field: 'totalPrice', message: 'قیمت کل باید عدد باشد', value: mapped.totalPrice });
      }
      if (mapped.mortgageAmount && isNaN(parseInt(mapped.mortgageAmount))) {
        rowErrors.push({ row: rowIndex, field: 'mortgageAmount', message: 'ودیعه باید عدد باشد', value: mapped.mortgageAmount });
      }
      if (mapped.rentAmount && isNaN(parseInt(mapped.rentAmount))) {
        rowErrors.push({ row: rowIndex, field: 'rentAmount', message: 'اجاره باید عدد باشد', value: mapped.rentAmount });
      }

      // Rental: must have mortgageAmount or rentAmount
      if (mapped.listingType === 'rental' && !mapped.mortgageAmount && !mapped.rentAmount) {
        rowErrors.push({ row: rowIndex, field: 'mortgageAmount', message: 'برای اجاره‌ای، ودیعه یا اجاره الزامی است' });
      }

      // Sale: must have totalPrice
      if (mapped.listingType === 'sale' && !mapped.totalPrice) {
        rowErrors.push({ row: rowIndex, field: 'totalPrice', message: 'برای فروشی، قیمت کل الزامی است' });
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
        continue;
      }

      validRows.push({ mapped, rowIndex });
    }

    // ── Duplicate Detection (title + region) — BATCH ──
    // C16a FIX: Batch duplicate check with grouped findMany instead of N+1
    const dupChecks: { title: string; regionId: string; rowIdx: number }[] = [];
    for (const { mapped, rowIndex } of validRows) {
      const regionId = mapped.regionCode ? regionMap.get(mapped.regionCode) : null;
      if (mapped.title && regionId) {
        dupChecks.push({ title: mapped.title, regionId: regionId as string, rowIdx: rowIndex });
      }
    }
    if (dupChecks.length > 0) {
      // Group by regionId for efficient batch queries
      const byRegion = new Map<string, { title: string; rowIdx: number }[]>();
      for (const dc of dupChecks) {
        if (!byRegion.has(dc.regionId)) byRegion.set(dc.regionId, []);
        byRegion.get(dc.regionId)!.push({ title: dc.title, rowIdx: dc.rowIdx });
      }
      for (const [regionId, checks] of byRegion) {
        const titles = [...new Set(checks.map(c => c.title))];
        const existingProps = await db.property.findMany({
          where: { title: { in: titles }, regionId, deletedAt: null },
          select: { id: true, code: true, title: true },
        });
        const existingByTitle = new Map(existingProps.map(p => [p.title, p]));
        for (const { title, rowIdx } of checks) {
          const existing = existingByTitle.get(title);
          if (existing) {
            duplicateInfo.push({
              row: rowIdx,
              field: 'title',
              value: title,
              existingId: existing.id,
              existingCode: existing.code,
            });
          }
        }
      }
    }

    const duplicateRowIndices = new Set(duplicateInfo.map((d) => d.row));

    // ── Preview Mode ──
    if (isPreview) {
      return jsonResponse({
        totalRows: rows.length,
        validRows: validRows.length,
        duplicateRows: duplicateRowIndices.size,
        errorRows: new Set(errors.map((e) => e.row)).size,
        errors: errors.slice(0, 50),
        duplicates: duplicateInfo.slice(0, 50),
        sample: validRows.filter((r) => !duplicateRowIndices.has(r.rowIndex)).slice(0, 5).map((r) => r.mapped),
      });
    }

    // ── Import Phase ──
    let created = 0;
    let skipped = 0;
    const createErrors: ImportError[] = [];

    // C16c FIX: Pre-generate all codes in a single DB call
    const rowsToImport = validRows.filter(({ rowIndex }) =>
      !(skipDuplicates && duplicateRowIndices.has(rowIndex))
    );
    skipped = validRows.length - rowsToImport.length;
    const bulkCodes = await generateBulkCodes('PR-', 'property', rowsToImport.length);
    let codeIndex = 0;

    for (const { mapped, rowIndex } of rowsToImport) {

      try {
        const regionId = mapped.regionName ? regionMap.get(mapped.regionName) || null : null;

        // C16b FIX: Use pre-loaded neighborhoods instead of N+1 DB query per row
        let neighborhoodId: string | null = null;
        if (regionId) {
          const matching = neighborhoods.find(n => n.regionId === regionId);
          neighborhoodId = matching?.id || null;
        }

        // Encrypt sensitive fields
        const encrypted = encryptPropertyFields({
          internalNotes: mapped.internalNotes || null,
        });

        const code = bulkCodes[codeIndex++];

        await db.$transaction(async (tx) => {
            const property = await tx.property.create({
              data: {
                code,
                title: mapped.title || '',
                propertyType: (mapped.propertyType || 'APARTMENT') as any,
                listingType: mapped.listingType || 'rental',
                address: mapped.address || null,
                regionId: regionMap.get(mapped.regionName)!, // validated above in validation phase
                neighborhoodId: neighborhoodId || undefined,
                buildingArea: mapped.buildingArea ? parseInt(mapped.buildingArea) : null,
                bedrooms: mapped.bedrooms ? parseInt(mapped.bedrooms) : null,
                floor: mapped.floor ? parseInt(mapped.floor) : null,
                totalFloors: mapped.totalFloors ? parseInt(mapped.totalFloors) : null,
                yearBuilt: mapped.yearBuilt ? parseInt(mapped.yearBuilt) : null,
                occupancyStatus: (mapped.occupancyStatus || null) as any,
                direction: (mapped.direction || null) as any,
                hasParking: mapped.hasParking === 'true' || mapped.hasParking === '۱' || mapped.hasParking === 'بله',
                hasElevator: mapped.hasElevator === 'true' || mapped.hasElevator === '۱' || mapped.hasElevator === 'بله',
                hasStorage: mapped.hasStorage === 'true' || mapped.hasStorage === '۱' || mapped.hasStorage === 'بله',
                internalNotes: encrypted.internalNotes || null,
                createdById: userId,
              },
            });

            // Create rental info if listing type is rental
            if (mapped.listingType === 'rental' && (mapped.mortgageAmount || mapped.rentAmount)) {
              await tx.rentalInfo.create({
                data: {
                  propertyId: property.id,
                  mortgageAmount: mapped.mortgageAmount ? BigInt(mapped.mortgageAmount) : 0n,
                  rentAmount: mapped.rentAmount ? BigInt(mapped.rentAmount) : 0n,
                  fileStatus: 'AVAILABLE',
                },
              });
            }

            // Create sale info if listing type is sale
            if (mapped.listingType === 'sale' && mapped.totalPrice) {
              await tx.saleInfo.create({
                data: {
                  propertyId: property.id,
                  totalPrice: BigInt(mapped.totalPrice),
                  deedType: (mapped.deedType || null) as any,
                  fileStatus: 'AVAILABLE',
                },
              });
            }
          });

        created++;
      } catch (error: unknown) {
        createErrors.push({
          row: rowIndex,
          message: `خطا در ایجاد ملک: ${(error instanceof Error ? error.message : String(error)) || 'خطای ناشناخته'}`,
        });
      }
    }

    const result: ImportResult = {
      success: true,
      totalRows: rows.length,
      created,
      duplicates: duplicateRowIndices.size,
      errors: errors.length + createErrors.length,
      errorDetails: [...errors, ...createErrors].slice(0, 100),
      duplicateDetails: duplicateInfo,
      duration: Date.now() - startTime,
    };

    // Audit log for bulk import
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.PROPERTY_BULK_IMPORT,
      entityType: 'property',
      entityId: 'bulk',
      newValue: JSON.stringify({ totalRows: rows.length, created, duplicates: duplicateRowIndices.size, errors: errors.length + createErrors.length }),
    });

    return jsonResponse(serializeBigInt(result), 201);
  } catch (error) {
    log.error('Import properties error:', error);
    return errorResponse('خطا در وارد کردن املاک', 500);
  }
}
