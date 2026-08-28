// ── POST /api/import/customers ──
// Import customers from CSV data.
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
  CUSTOMER_HEADER_MAP,
  mapRow,
  validatePhoneImport,
  validateRequired,
  parseTags,
  type ImportError,
  type ImportResult,
} from '@/lib/csv-import';
import { encryptCustomerFields } from '@/lib/field-encryption';
import { hashField } from '@/lib/encryption'; // Still needed for duplicate detection
import { createWithCode, generateBulkCodes } from '@/lib/api-helpers';

const log = createLogger('ImportCustomers');

// Valid enum values for customer import
const VALID_SOURCES = ['DIVAR', 'IN_PERSON', 'PREVIOUS_CUSTOMER', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'COLLEAGUE_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE', 'OTHER'];
const VALID_ROLES = ['LANDLORD', 'TENANT', 'SELLER', 'BUYER', 'BUY_REQUESTER', 'RENT_REQUESTER', 'OWNER', 'REFERRER'];

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  try {
    const authResult = await requirePermission(request, 'CUSTOMER_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const body = await parseRequestBody(request);

    if (!body.data || typeof body.data !== 'string') {
      return errorResponse('داده CSV الزامی است (data)', 400);
    }

    const isPreview = body.preview === true;
    const skipDuplicates = body.skipDuplicates !== false; // default: true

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

    for (let i = 0; i < rows.length; i++) {
      const mapped = mapRow(rows[i], CUSTOMER_HEADER_MAP);
      const rowIndex = i + 1;
      const rowErrors: ImportError[] = [];

      // Required fields
      if (!validateRequired(mapped.firstName)) {
        rowErrors.push({ row: rowIndex, field: 'firstName', message: 'نام الزامی است', value: mapped.firstName });
      }
      if (!validateRequired(mapped.phonePrimary)) {
        rowErrors.push({ row: rowIndex, field: 'phonePrimary', message: 'شماره تماس اصلی الزامی است', value: mapped.phonePrimary });
      }

      // Phone validation
      if (mapped.phonePrimary && !validatePhoneImport(mapped.phonePrimary)) {
        rowErrors.push({ row: rowIndex, field: 'phonePrimary', message: 'شماره تلفن اصلی نامعتبر است', value: mapped.phonePrimary });
      }
      if (mapped.phoneSecondary && !validatePhoneImport(mapped.phoneSecondary)) {
        rowErrors.push({ row: rowIndex, field: 'phoneSecondary', message: 'شماره تلفن فرعی نامعتبر است', value: mapped.phoneSecondary });
      }

      // Enum validation
      if (mapped.source && !VALID_SOURCES.includes(mapped.source)) {
        rowErrors.push({ row: rowIndex, field: 'source', message: `منبع نامعتبر: ${mapped.source}`, value: mapped.source });
      }
      if (mapped.role && !VALID_ROLES.includes(mapped.role)) {
        rowErrors.push({ row: rowIndex, field: 'role', message: `نقش نامعتبر: ${mapped.role}`, value: mapped.role });
      }

      // Region name lookup
      if (mapped.regionName && !regionMap.has(mapped.regionName)) {
        rowErrors.push({ row: rowIndex, field: 'regionName', message: `منطقه یافت نشد: ${mapped.regionName}`, value: mapped.regionName });
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
        continue;
      }

      validRows.push({ mapped, rowIndex });
    }

    // ── Duplicate Detection Phase (BATCH) ──
    // C16a FIX: Batch phone duplicate check with single findMany + IN clause
    // instead of N+1 sequential findFirst calls (saves ~1000 queries)
    const phoneHashesToCheck: { hash: string; rowIdx: number; phone: string }[] = [];
    for (const { mapped, rowIndex } of validRows) {
      if (mapped.phonePrimary) {
        const normalized = mapped.phonePrimary.replace(/\D/g, '');
        const phoneHash = hashField(normalized);
        phoneHashesToCheck.push({ hash: phoneHash, rowIdx: rowIndex, phone: mapped.phonePrimary });
      }
    }
    if (phoneHashesToCheck.length > 0) {
      const uniqueHashes = [...new Set(phoneHashesToCheck.map(h => h.hash))];
      const existingCustomers = await db.customer.findMany({
        where: { phoneHash: { in: uniqueHashes }, deletedAt: null },
        select: { id: true, code: true, phoneHash: true },
      });
      const existingByHash = new Map(existingCustomers.map(c => [c.phoneHash, c]));
      for (const { hash, rowIdx, phone } of phoneHashesToCheck) {
        const existing = existingByHash.get(hash);
        if (existing) {
          duplicateInfo.push({
            row: rowIdx,
            field: 'phonePrimary',
            value: phone,
            existingId: existing.id,
            existingCode: existing.code,
          });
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

    // C16c FIX: Pre-generate all codes in a single DB call instead of N+1
    const rowsToImport = validRows.filter(({ rowIndex }) =>
      !(skipDuplicates && duplicateRowIndices.has(rowIndex))
    );
    skipped = validRows.length - rowsToImport.length;
    const bulkCodes = await generateBulkCodes('C-', 'customer', rowsToImport.length);
    let codeIndex = 0;

    for (const { mapped, rowIndex } of rowsToImport) {

      try {
        const fullName = `${mapped.firstName || ''} ${mapped.lastName || ''}`.trim();
        const regionId = mapped.regionName ? regionMap.get(mapped.regionName) || null : null;

        // Encrypt phone fields + generate phoneHash/nationalIdHash
        const encrypted = encryptCustomerFields({
          phonePrimary: mapped.phonePrimary,
          phoneSecondary: mapped.phoneSecondary || null,
          nationalId: mapped.nationalId || null,
        });

        const code = bulkCodes[codeIndex++];

        await db.$transaction(async (tx) => {
            const cust = await tx.customer.create({
              data: {
                code,
                firstName: mapped.firstName || '',
                lastName: mapped.lastName || '',
                fullName: fullName || code,
                phonePrimary: encrypted.phonePrimary || '',
                phoneSecondary: encrypted.phoneSecondary || null,
                phoneHash: encrypted.phoneHash || null,
                nationalId: mapped.nationalId || null,
                nationalIdHash: encrypted.nationalIdHash || null,
                address: mapped.address || null,
                regionId,
                description: mapped.description || null,
                importance: mapped.importance ? parseInt(mapped.importance) : 0,
                createdById: userId,
              },
            });

            // Create source record
            if (mapped.source) {
              await tx.customerSourceRecord.create({
                data: { customerId: cust.id, source: mapped.source as any },
              });
            }

            // Create roles
            if (mapped.role) {
              const roles = mapped.role.split(/[,;،]/).map((r: string) => r.trim()).filter((r: string) => r.length > 0);
              if (roles.length > 0) {
                await tx.customerRole.createMany({
                  data: roles.map((r: string) => ({ customerId: cust.id, role: r as any })),
                });
              }
            }

            // Create tags
            const tags = parseTags(mapped.tags || '');
            if (tags.length > 0) {
              await tx.customerTag.createMany({
                data: tags.map((tag: string) => ({ customerId: cust.id, tag })),
              });
            }
          });

        created++;
      } catch (error: unknown) {
        createErrors.push({
          row: rowIndex,
          message: `خطا در ایجاد مشتری: ${(error instanceof Error ? error.message : String(error)) || 'خطای ناشناخته'}`,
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
      action: AUDIT_ACTIONS.CUSTOMER_BULK_IMPORT,
      entityType: 'customer',
      entityId: 'bulk',
      newValue: JSON.stringify({ totalRows: rows.length, created, duplicates: duplicateRowIndices.size, errors: errors.length + createErrors.length }),
    });

    return jsonResponse(serializeBigInt(result), 201);
  } catch (error) {
    log.error('Import customers error:', error);
    return errorResponse('خطا در وارد کردن مشتریان', 500);
  }
}
