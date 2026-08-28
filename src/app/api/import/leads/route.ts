// ── POST /api/import/leads ──
// Import leads from CSV data.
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
  LEAD_HEADER_MAP,
  mapRow,
  validatePhoneImport,
  validateRequired,
  parseTags,
  type ImportError,
  type ImportResult,
} from '@/lib/csv-import';
import { encryptLeadFields, normalizePhone } from '@/lib/lead-encryption';
import { hashField } from '@/lib/encryption';
import { createWithCode, generateBulkCodes } from '@/lib/api-helpers';
import { executeAutomation } from '@/lib/automation-engine';

const log = createLogger('ImportLeads');

// Valid enum values for lead import
const VALID_SOURCES = ['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'COLD_CALL', 'EMAIL', 'ADVERTISEMENT', 'OTHER'];
const VALID_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION', 'WON', 'LOST', 'ARCHIVED'];

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  try {
    const authResult = await requirePermission(request, 'LEAD_CREATE');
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

    // Pre-load users for consultant lookup (by name)
    const users = await db.user.findMany({ where: { isActive: true }, select: { id: true, name: true }, take: 200 });
    const userMap = new Map(users.map((u) => [u.name, u.id]));

    for (let i = 0; i < rows.length; i++) {
      const mapped = mapRow(rows[i], LEAD_HEADER_MAP);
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

      // Enum validation
      if (mapped.source && !VALID_SOURCES.includes(mapped.source)) {
        rowErrors.push({ row: rowIndex, field: 'source', message: `منبع نامعتبر: ${mapped.source}`, value: mapped.source });
      }
      if (mapped.status && !VALID_STATUSES.includes(mapped.status)) {
        rowErrors.push({ row: rowIndex, field: 'status', message: `وضعیت نامعتبر: ${mapped.status}`, value: mapped.status });
      }

      // Region name lookup
      if (mapped.regionName && !regionMap.has(mapped.regionName)) {
        rowErrors.push({ row: rowIndex, field: 'regionName', message: `منطقه یافت نشد: ${mapped.regionName}`, value: mapped.regionName });
      }

      if (mapped.estimatedValue && isNaN(parseInt(mapped.estimatedValue))) {
        rowErrors.push({ row: rowIndex, field: 'estimatedValue', message: 'ارزش تخمینی باید عدد باشد', value: mapped.estimatedValue });
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
        continue;
      }

      validRows.push({ mapped, rowIndex });
    }

    // ── Duplicate Detection Phase (BATCH) ──
    // C16a FIX: Batch phone duplicate check with single findMany + IN clause
    const phoneHashesToCheck: { hash: string; rowIdx: number; phone: string }[] = [];
    for (const { mapped, rowIndex } of validRows) {
      if (mapped.phonePrimary) {
        const normalized = normalizePhone(mapped.phonePrimary);
        if (normalized) {
          const phoneHash = hashField(normalized);
          phoneHashesToCheck.push({ hash: phoneHash, rowIdx: rowIndex, phone: mapped.phonePrimary });
        }
      }
    }
    if (phoneHashesToCheck.length > 0) {
      const uniqueHashes = [...new Set(phoneHashesToCheck.map(h => h.hash))];
      const existingLeads = await db.lead.findMany({
        where: { phoneHash: { in: uniqueHashes }, deletedAt: null },
        select: { id: true, code: true, phoneHash: true },
      });
      const existingByHash = new Map(existingLeads.map(l => [l.phoneHash, l]));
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

    // C16c FIX: Pre-generate all codes in a single DB call
    const rowsToImport = validRows.filter(({ rowIndex }) =>
      !(skipDuplicates && duplicateRowIndices.has(rowIndex))
    );
    skipped = validRows.length - rowsToImport.length;
    const bulkCodes = await generateBulkCodes('L-', 'lead', rowsToImport.length);
    let codeIndex = 0;

    for (const { mapped, rowIndex } of rowsToImport) {

      try {
        const fullName = `${mapped.firstName || ''} ${mapped.lastName || ''}`.trim();
        const regionId = mapped.regionName ? regionMap.get(mapped.regionName) || null : null;
        const assignedUserId = mapped.consultantCode ? userMap.get(mapped.consultantCode) || userId : userId;

        // Encrypt lead fields
        const encrypted = encryptLeadFields({
          phonePrimary: mapped.phonePrimary,
          phoneSecondary: mapped.phoneSecondary || null,
        });

        const code = bulkCodes[codeIndex++];

        const lead = await db.$transaction(async (tx) => {
            const lead = await tx.lead.create({
              data: {
                code,
                firstName: mapped.firstName || '',
                lastName: mapped.lastName || '',
                fullName: fullName || code,
                phonePrimary: encrypted.phonePrimary || '',
                phoneSecondary: encrypted.phoneSecondary || null,
                phoneHash: encrypted.phoneHash || null,
                email: mapped.email || null,
                company: mapped.company || null,
                title: mapped.title || null,
                source: (mapped.source || 'DIRECT_CALL') as any,
                status: (mapped.status || 'NEW') as any,
                score: mapped.score ? parseInt(mapped.score) : 0,
                estimatedValue: mapped.estimatedValue ? BigInt(mapped.estimatedValue) : null,
                description: mapped.description || null,
                regionId,
                assignedUserId,
              },
            });

            // Create tags
            const tags = parseTags(mapped.tags || '');
            if (tags.length > 0) {
              await tx.leadTag.createMany({
                data: tags.map((tag: string) => ({ leadId: lead.id, tag })),
              });
            }

            return lead;
          });

        created++;

        // Trigger automation for new leads (non-blocking)
        if (mapped.status === 'NEW' || !mapped.status) {
          executeAutomation('LEAD_CREATED', { leadId: lead.id, userId, source: mapped.source || 'DIRECT_CALL' }).catch(() => {});
        }
      } catch (error: unknown) {
        createErrors.push({
          row: rowIndex,
          message: `خطا در ایجاد لید: ${(error instanceof Error ? error.message : String(error)) || 'خطای ناشناخته'}`,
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
      action: AUDIT_ACTIONS.LEAD_BULK_IMPORT,
      entityType: 'lead',
      entityId: 'bulk',
      newValue: JSON.stringify({ totalRows: rows.length, created, duplicates: duplicateRowIndices.size, errors: errors.length + createErrors.length }),
    });

    return jsonResponse(serializeBigInt(result), 201);
  } catch (error) {
    log.error('Import leads error:', error);
    return errorResponse('خطا در وارد کردن لیدها', 500);
  }
}
