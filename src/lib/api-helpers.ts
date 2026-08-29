import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getSessionUser, hasPermission, authErrorResponse, permissionErrorResponse, PERMISSIONS } from '@/lib/auth';

import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
// ── Session helpers (extracted from middleware-injected headers) ──

/** Get session user info from request (middleware injects x-session-* headers) */
const log = createLogger('APIHelpers');
export function getSessionFromRequest(request: NextRequest): { userId: string; role: string } | null {
  const userId = request.headers.get('x-session-userid');
  const role = request.headers.get('x-session-role');
  if (!userId || !role) return null;
  return { userId, role };
}

/** Require authentication — returns user info or sends 401 error response */
export async function requireAuth(request: NextRequest): Promise<{ userId: string; role: string } | NextResponse> {
  // First try middleware-injected headers (fastest path)
  const fromHeaders = getSessionFromRequest(request);
  if (fromHeaders) {
    // ── FK-SAFETY FIX: verify the session user still exists & is active in DB ──
    // The proxy middleware only verifies the token signature, NOT the database.
    // After a re-seed / data restore the cookie may reference a ghost user;
    // writes using that id as createdById/audit userId failed with cryptic
    // P2003 "کلید خارجی نامعتبر است" toasts. Validate here and answer with a
    // clean 401 (contains «منقضی» so the client auto-logs-out silently).
    // Bonus: role is read from DB, so role changes take effect immediately.
    const dbUser = await db.user.findUnique({
      where: { id: fromHeaders.userId },
      select: { id: true, role: true, isActive: true },
    });
    if (!dbUser || !dbUser.isActive) {
      return authErrorResponse(ERRORS.AUTH_SESSION_EXPIRED);
    }
    return { userId: dbUser.id, role: dbUser.role };
  }

  // Fallback: verify token directly (for cases where middleware didn't run)
  const user = await getSessionUser(request);
  if (!user) return authErrorResponse();
  return { userId: user.id, role: user.role };
}

/** Require specific permission — returns user info or sends 403 error */
export async function requirePermission(
  request: NextRequest,
  permission: keyof typeof PERMISSIONS
): Promise<{ userId: string; role: string } | NextResponse> {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult; // 401

  if (!hasPermission(authResult.role, permission)) {
    return permissionErrorResponse();
  }
  return authResult;
}

/** Get session user ID (convenience) — null if not authenticated */
export function getUserId(request: NextRequest): string | null {
  const session = getSessionFromRequest(request);
  return session?.userId || null;
}

/** Get session role (convenience) — null if not authenticated */
export function getUserRole(request: NextRequest): string | null {
  const session = getSessionFromRequest(request);
  return session?.role || null;
}

// ── H5 FIX: Safe JSON body parser — returns 400 for malformed JSON ──
export class JsonParseError extends Error {
  constructor(message: string = ERRORS.VALIDATION_INVALID_JSON) {
    super(message);
    this.name = 'JsonParseError';
  }
}

/**
 * Coerce a client-supplied date value (ISO string "YYYY-MM-DD", full ISO
 * timestamp, or Date) into a Prisma DateTime value — null when empty/invalid.
 * Prevents crashes from free-text dates reaching DateTime columns.
 */
export function toDateOrNull(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(String(value));
  return isNaN(d.getTime()) ? null : d;
}

/** Parse request JSON body, throwing JsonParseError (400) for malformed input instead of SyntaxError (500) */
export async function parseRequestBody(request: NextRequest): Promise<any> {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new JsonParseError(ERRORS.VALIDATION_INVALID_JSON);
    }
    throw error;
  }
}

// Re-export auth types for convenience
export { PERMISSIONS } from '@/lib/auth';
export { AUDIT_ACTIONS, createAuditLog, sanitizeAuditData } from '@/lib/audit';

// BigInt serialization helper - converts BigInt values to strings in JSON
// Generic overload preserves type information for callers
export function serializeBigInt<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj as T;
  if (typeof obj === 'bigint') return obj.toString() as unknown as T;
  if (Array.isArray(obj)) return obj.map(serializeBigInt) as unknown as T;
  if (obj instanceof Date) return obj.toISOString() as unknown as T;
  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = serializeBigInt(value);
    }
    return result as unknown as T;
  }
  return obj;
}

// Standard JSON response with BigInt serialization
export function jsonResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(serializeBigInt(data), { status });
}

// Error response helper
export function errorResponse(message: string, status = 400, details?: unknown): NextResponse {
  return NextResponse.json(
    { error: message, details: details ? serializeBigInt(details) : undefined },
    { status }
  );
}

// Pagination helper - extracts page and pageSize from query params
// H8 FIX: safeParseInt guards against NaN — parseInt('abc') is NaN and
// Math.max(1, NaN) propagates NaN into skip/take, crashing Prisma with a 500.
// Invalid input now falls back to defaults instead.
export function getPaginationParams(request: NextRequest) {
  const url = new URL(request.url);
  const page = Math.max(1, safeParseInt(url.searchParams.get('page')) ?? 1);
  const pageSize = Math.min(100, Math.max(1, safeParseInt(url.searchParams.get('pageSize')) ?? 20));
  const skip = (page - 1) * pageSize;
  const take = pageSize;
  return { page, pageSize, skip, take };
}

// Paginated response format
export function paginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  pageSize: number
): { data: T[]; total: number; page: number; pageSize: number } {
  return {
    data: serializeBigInt(data),
    total,
    page,
    pageSize,
  };
}

// Get search param helper
export function getSearchParams(request: NextRequest) {
  return new URL(request.url).searchParams;
}

// Sorting helper - extracts sortBy and sortOrder from query params
// Returns Prisma-compatible orderBy object
export function getOrderBy(request: NextRequest, defaultSort: Record<string, string> = { createdAt: 'desc' }): Record<string, string> {
  const params = getSearchParams(request);
  const sortBy = params.get('sortBy');
  const sortOrder = params.get('sortOrder') || 'asc';

  if (!sortBy) return defaultSort;

  // Whitelist of sortable fields to prevent injection
  const allowedFields = new Set([
    'createdAt', 'updatedAt', 'code', 'title', 'buildingArea', 'bedrooms',
    'floor', 'yearBuilt', 'direction', 'propertyType', 'listingType',
    'isActive', 'firstName', 'lastName', 'phonePrimary', 'importance',
    'cooperationStatus', 'requirementType', 'status', 'urgency', 'deadline',
    'startDate', 'endDate', 'mortgageAmount', 'rentAmount', 'totalPrice',
    'amount', 'dueDate', 'description', 'name', 'city', 'sortOrder',
    'email', 'role',
    'score', 'probability', 'value', 'dueDate', 'priority', 'subject',
  ]);

  if (!allowedFields.has(sortBy)) return defaultSort;

  const order = sortOrder === 'desc' ? 'desc' : 'asc';
  return { [sortBy]: order };
}

// ── Boolean filter helper — properly handles "false" values ──
export function getBooleanFilter(params: URLSearchParams, key: string): boolean | undefined {
  const value = params.get(key);
  if (value === null || value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

// ── BigInt filter helper — validates instead of defaulting to 0 ──
export function parseBigIntFilter(value: string | null): bigint | undefined {
  if (!value) return undefined;
  try {
    const num = BigInt(value);
    if (num < 0) return undefined; // negative is invalid
    return num;
  } catch {
    return undefined; // non-numeric is invalid, skip filter entirely
  }
}

// ── M4 FIX: Iran timezone helper — UTC+3:30 ──
// All date boundary comparisons (today, tomorrow, overdue) should use Iran timezone
// instead of server-local time. Iran's offset is +3:30 (no DST).
export function getIranToday(): { today: Date; tomorrow: Date; now: Date } {
  const now = new Date();
  // Iran Standard Time: UTC+3:30
  const iranOffsetMs = (3 * 60 + 30) * 60 * 1000;
  const utcTime = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
  const iranTime = new Date(utcTime + iranOffsetMs);

  const today = new Date(iranTime);
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return { today, tomorrow, now: iranTime };
}

// ── M6 FIX: Code generation with $transaction for race-condition safety ──
// ── H8 FIX: Numeric max code detection — string sort causes C-009 > C-00011, leading to collisions ──
// ── H9 FIX: Map short model names to actual Prisma model names ──
const PRISMA_MODEL_MAP: Record<string, string> = {
  customer: 'customer',
  property: 'property',
  requirement: 'customerRequirement',
  contract: 'rentalContract',
  lead: 'lead',
  deal: 'deal',
};

// Map short model names to the actual SQLite table names (for raw SQL).
// Hardcoded constants — never derived from user input, so no injection risk.
const PRISMA_TABLE_MAP: Record<string, string> = {
  customer: 'Customer',
  property: 'Property',
  requirement: 'CustomerRequirement',
  contract: 'RentalContract',
  lead: 'Lead',
  deal: 'Deal',
};

export async function generateNextCode(prefix: string, model: 'customer' | 'property' | 'requirement' | 'contract' | 'lead' | 'deal'): Promise<string> {
  // Use $transaction to prevent race conditions — two concurrent calls could
  // otherwise get the same "nextNum" and create duplicate codes.
  const table = PRISMA_TABLE_MAP[model];
  const code = await db.$transaction(async (tx) => {
    // ── H8 FIX: numeric MAX instead of string sort ──
    // String sort makes 'C-009' > 'C-00011' which causes collisions with mixed-length padding.
    //
    // ── SCALE FIX: single SQLite aggregate pass instead of shipping every
    // code row to JS. The old code called findMany({ where: { code: { startsWith } } })
    // which transferred ALL matching rows (e.g. 100k customers) over the bridge
    // on EVERY insert — O(n) per create. Computing MAX(CAST(...)) inside SQLite
    // is O(n) once, in C, transferring one integer back.
    const rows = await tx.$queryRaw<Array<{ m: bigint | null }>>(Prisma.sql`
      SELECT MAX(CAST(SUBSTR(code, ${prefix.length + 1}) AS INTEGER)) AS m
      FROM ${Prisma.raw(`"${table}"`)}
      WHERE code LIKE ${prefix + '%'}
    `);
    const maxNum = rows[0]?.m ? Number(rows[0].m) : 0;
    const nextNum = maxNum + 1;
    return `${prefix}${String(nextNum).padStart(5, '0')}`;
  }, {
    maxWait: 5000,  // max time to wait for transaction to start
    timeout: 10000, // max time for transaction to complete
    isolationLevel: 'Serializable', // strongest isolation to prevent phantom reads
  });

  return code;
}

// ── H3 FIX: Retry wrapper for create operations that use generateNextCode ──
// If two concurrent requests get the same code, the second INSERT will fail with
// Prisma P2002 (unique constraint violation). This wrapper retries with a new code.
export async function createWithCode<T>(
  prefix: string,
  model: 'customer' | 'property' | 'requirement' | 'contract' | 'lead' | 'deal',
  createFn: (code: string) => Promise<T>,
  maxRetries = 3
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const code = await generateNextCode(prefix, model);
    try {
      return await createFn(code);
    } catch (error: unknown) {
      // Prisma unique constraint violation on 'code' field — retry
      const prismaError = error as { code?: string; meta?: { target?: string[] } };
      if (prismaError?.code === 'P2002' && prismaError?.meta?.target?.includes('code')) {
        log.warn(`[H3] Code collision detected (${code}), retrying (attempt ${attempt + 1}/${maxRetries})`);
        continue;
      }
      throw error; // other errors — propagate
    }
  }
  throw new Error(`Failed to generate unique code after ${maxRetries} attempts`);
}

// ── C16c FIX: Bulk code generation for import routes ──
// Instead of calling generateNextCode per row (N transactions with N findMany calls),
// this function does a single transaction to find the max code, then generates
// all codes in memory. Saves ~1000 transactions per import.
export async function generateBulkCodes(
  prefix: string,
  model: 'customer' | 'property' | 'requirement' | 'contract' | 'lead' | 'deal',
  count: number
): Promise<string[]> {
  if (count <= 0) return [];

  const table = PRISMA_TABLE_MAP[model];

  const maxNum = await db.$transaction(async (tx) => {
    // ── SCALE FIX: same single-pass aggregate as generateNextCode ──
    const rows = await tx.$queryRaw<Array<{ m: bigint | null }>>(Prisma.sql`
      SELECT MAX(CAST(SUBSTR(code, ${prefix.length + 1}) AS INTEGER)) AS m
      FROM ${Prisma.raw(`"${table}"`)}
      WHERE code LIKE ${prefix + '%'}
    `);
    return rows[0]?.m ? Number(rows[0].m) : 0;
  }, {
    maxWait: 5000,
    timeout: 10000,
    isolationLevel: 'Serializable',
  });

  const codes: string[] = [];
  for (let i = 1; i <= count; i++) {
    codes.push(`${prefix}${String(maxNum + i).padStart(5, '0')}`);
  }
  return codes;
}

// Import db for generateNextCode
import { db } from '@/lib/db';

// Persian direction mapping
export const DIRECTION_MAP: Record<string, string> = {
  'جنوبی': 'SOUTH',
  'شمالی': 'NORTH',
  'شرقی': 'EAST',
  'غربی': 'WEST',
  'شمالی-جنوبی': 'NORTH_SOUTH',
  'چندجهتی': 'MULTI_DIRECTION',
  'گوشه': 'CORNER',
  'دیگر': 'OTHER',
};

// Reverse direction mapping (English to Persian)
export const DIRECTION_MAP_REVERSE: Record<string, string> = {
  'SOUTH': 'جنوبی',
  'NORTH': 'شمالی',
  'EAST': 'شرقی',
  'WEST': 'غربی',
  'NORTH_SOUTH': 'شمالی-جنوبی',
  'MULTI_DIRECTION': 'چندجهتی',
  'CORNER': 'گوشه',
  'OTHER': 'دیگر',
};

// Persian number words to digits
export const PERSIAN_NUMBER_WORDS: Record<string, number> = {
  'یک': 1,
  'دو': 2,
  'سه': 3,
  'چهار': 4,
  'پنج': 5,
  'شش': 6,
  'هفت': 7,
  'هشت': 8,
  'نه': 9,
  'ده': 10,
};

// Persian bedroom synonyms
export const BEDROOM_SYNONYMS: Record<string, number> = {
  'یک خواب': 1,
  'دودار': 2,
  'دو خواب': 2,
  'سه خواب': 3,
  'سه دار': 3,
  'چهارخواب': 4,
  'چهار خواب': 4,
  'پنج خواب': 5,
};

// ── H6 FIX: Enum validation — prevent invalid enum values from causing 500 errors ──
export const VALID_ENUMS: Record<string, string[]> = {
  // Property enums
  propertyType: ['APARTMENT', 'VILLA', 'YARD_HOUSE', 'SHOP', 'COMMERCIAL', 'OFFICE', 'LAND', 'GARDEN', 'OLD_HOUSE', 'OTHER'],
  listingType: ['rental', 'sale'],
  direction: ['NORTH', 'SOUTH', 'EAST', 'WEST', 'NORTH_SOUTH', 'MULTI_DIRECTION', 'CORNER', 'OTHER'],
  occupancyStatus: ['EMPTY', 'OWNER_OCCUPIED', 'TENANT_OCCUPIED', 'BEING_EVACUATED', 'UNKNOWN'],
  // Rental enums
  rentalTransferType: ['FULL_MORTGAGE', 'MORTGAGE_AND_RENT'],
  rentalFileStatus: ['AVAILABLE', 'UNDER_REVIEW', 'RESERVED', 'NEGOTIATING', 'RENTED_BY_US', 'RENTED_BY_OTHERS', 'OWNER_WITHDRAWN', 'AD_EXPIRED', 'INACTIVE', 'ARCHIVED'],
  // Sale enums
  saleFileStatus: ['AVAILABLE', 'UNDER_REVIEW', 'RESERVED', 'NEGOTIATING', 'SOLD_BY_US', 'SOLD_BY_OTHERS', 'OWNER_WITHDRAWN', 'INACTIVE', 'ARCHIVED'],
  deedType: ['SINGLE_PAGE_UNIQUE', 'SINGLE_PAGE_NO_UNIQUE', 'BOOKLET', 'SALE_CONTRACT', 'POWER_OF_ATTORNEY', 'PROMISSORY', 'SIX_DANG', 'JOINT', 'OTHER'],
  // Requirement enums
  requirementType: ['BUY', 'RENT'],
  requirementStatus: ['NEW', 'UNREVIEWED', 'UNDER_REVIEW', 'MATCH_FOUND', 'NO_MATCH', 'OPTION_PROPOSED', 'CUSTOMER_CONTACTED', 'VISIT_ARRANGED', 'AWAITING_DECISION', 'DEAL_DONE', 'CANCELLED', 'DEADLINE_EXPIRED', 'ARCHIVED'],
  // Contact enums
  contactType: ['INBOUND_CALL', 'OUTBOUND_CALL', 'SMS', 'IN_PERSON', 'MESSENGER', 'OTHER'],
  // Contract enums
  contractStatus: ['ACTIVE', 'NEAR_END', 'EXPIRED', 'EXTENDED', 'NOT_EXTENDED', 'DEFINITE_EVACUATION', 'TERMINATED', 'ARCHIVED'],
  paymentMethod: ['CASH', 'BANK_TRANSFER', 'CARD', 'CHECK', 'BANK_DRAFT', 'OTHER'],
  // Customer enums
  customerSource: ['DIVAR', 'IN_PERSON', 'PREVIOUS_CUSTOMER', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'COLLEAGUE_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE', 'OTHER'],
  customerRoleType: ['LANDLORD', 'TENANT', 'SELLER', 'BUYER', 'BUY_REQUESTER', 'RENT_REQUESTER', 'OWNER', 'REFERRER'],
  cooperationStatus: ['COOPERATIVE', 'NEUTRAL', 'UNCOOPERATIVE', 'PENDING'],
  // Renewal
  renewalResult: ['WILL_RENEW', 'WILL_NOT_RENEW', 'TENANT_EVACUATING', 'OWNER_SELLING', 'NEW_PRICE_PROPOSED'],
  // Notification
  notificationType: ['CONTRACT_NEAR_END', 'FOLLOWUP_OVERDUE', 'DIVAR_UNCONTACTED', 'REQUEST_NEAR_DEADLINE', 'REQUEST_EXPIRED', 'FOLLOWUP_TODAY', 'PROPERTY_MATCHED', 'STATUS_CHANGED', 'CONTRACT_NOT_EXTENDED'],

  // Lead enums (v1.1)
  leadStatus: ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION', 'WON', 'LOST', 'ARCHIVED'],
  leadSource: ['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'COLD_CALL', 'EMAIL', 'ADVERTISEMENT', 'OTHER'],

  // Deal enums (v1.1)
  dealStage: ['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSING', 'WON', 'LOST'],

  // Activity enums (v1.1)
  activityType: ['CALL', 'SMS', 'EMAIL', 'VISIT', 'MEETING', 'NOTE', 'FOLLOWUP', 'TASK_COMPLETED', 'DEAL_UPDATED', 'LEAD_UPDATED', 'OTHER'],

  // Task enums (v1.1)
  taskStatus: ['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED'],
  taskPriority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],

  // Automation enums (v1.1)
  automationTriggerType: ['LEAD_CREATED', 'LEAD_STATUS_CHANGED', 'DEAL_STAGE_CHANGED', 'TASK_OVERDUE', 'ACTIVITY_CREATED', 'SCHEDULED'],
  automationActionType: ['UPDATE_LEAD_STATUS', 'CREATE_TASK', 'SEND_NOTIFICATION', 'ASSIGN_LEAD', 'ADD_TAG', 'UPDATE_DEAL_STAGE'],
};

/** Validate an enum field value — returns error 400 response if invalid, null if valid */
export function validateEnum(fieldLabel: string, value: string | undefined | null, enumName: keyof typeof VALID_ENUMS): NextResponse | null {
  if (!value) return null; // undefined/null values are allowed (optional fields)
  const allowed = VALID_ENUMS[enumName];
  if (!allowed) return null; // unknown enum name — skip validation
  if (!allowed.includes(value)) {
    return errorResponse(`مقدار ${fieldLabel} نامعتبر است. مقادیر مجاز: ${allowed.join('، ')}`, 400);
  }
  return null;
}

// ── L4 FIX: Phone number format validation (Iranian mobile + fixed-line) ──
const IRAN_MOBILE_REGEX = /^09[0-9]{9}$/;
const IRAN_FIXED_LINE_REGEX = /^0[0-9]{2,3}[0-9]{7}$/;

/** Validate an Iranian phone number — returns error 400 response if invalid, null if valid */
export function validatePhone(fieldLabel: string, value: string): NextResponse | null {
  if (!value || value.trim() === '') return null; // empty = skip (required check handles this)
  const trimmed = value.trim();
  if (trimmed.length > 15) {
    return errorResponse(`${fieldLabel} بیش از حد طولانی است (حداکثر ۱۵ رقم)`, 400);
  }
  if (!IRAN_MOBILE_REGEX.test(trimmed) && !IRAN_FIXED_LINE_REGEX.test(trimmed)) {
    return errorResponse(`${fieldLabel} نامعتبر است — شماره موبایل: ۰۹XXXXXXXXX یا تلفن ثابت: ۰XXXXXXXXX`, 400);
  }
  return null;
}

// ── L5 FIX: String length validation helper ──
/** Validate string field length — returns error 400 response if too long, null if valid */
export function validateStringLength(fieldLabel: string, value: string | undefined | null, maxLength: number): NextResponse | null {
  if (!value) return null; // undefined/null = skip
  if (value.length > maxLength) {
    return errorResponse(`${fieldLabel} بیش از حد طولانی است (حداکثر ${maxLength} کاراکتر)`, 400);
  }
  return null;
}

// ── L6 FIX: Numeric range validation helper ──
/** Validate numeric field range — returns error 400 response if out of bounds, null if valid */
export function validateRange(fieldLabel: string, value: number | undefined | null, min: number, max: number): NextResponse | null {
  if (value === undefined || value === null) return null; // undefined/null = skip
  if (value < min || value > max) {
    return errorResponse(`${fieldLabel} باید بین ${min} و ${max} باشد`, 400);
  }
  return null;
}

/** Validate min-max range pair — returns error 400 if min > max, null if valid */
export function validateMinMax(minLabel: string, maxLabel: string, minVal: number | undefined | null, maxVal: number | undefined | null): NextResponse | null {
  if (minVal !== undefined && minVal !== null && maxVal !== undefined && maxVal !== null && minVal > maxVal) {
    return errorResponse(`${minLabel} باید کمتر از ${maxLabel} باشد`, 400);
  }
  return null;
}

// ── L7 FIX: Validate that a foreign key entity exists AND is not soft-deleted ──
export async function validateActiveFK(
  model: any, // Prisma model delegate
  id: string,
  entityLabel: string
): Promise<NextResponse | null> {
  const entity = await model.findUnique({ where: { id } });
  if (!entity) {
    return errorResponse(`${entityLabel} یافت نشد`, 404);
  }
  if (entity.deletedAt) {
    return errorResponse(`${entityLabel} حذف شده و قابل استفاده نیست`, 400);
  }
  return null; // valid — entity exists and is active
}

// ── L14 FIX: parseInt with NaN guard ──
export function safeParseInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const num = parseInt(value);
  return isNaN(num) ? undefined : num;
}

// Property type Persian mapping
export const PROPERTY_TYPE_MAP: Record<string, string> = {
  'آپارتمان': 'APARTMENT',
  'ویلا': 'VILLA',
  'خانه حیاطدار': 'YARD_HOUSE',
  'مغازه': 'SHOP',
  'تجاری': 'COMMERCIAL',
  'دفتر': 'OFFICE',
  'زمین': 'LAND',
  'باغ': 'GARDEN',
  'خانه قدیمی': 'OLD_HOUSE',
  'دیگر': 'OTHER',
};

// Property type reverse mapping
export const PROPERTY_TYPE_MAP_REVERSE: Record<string, string> = {
  'APARTMENT': 'آپارتمان',
  'VILLA': 'ویلا',
  'YARD_HOUSE': 'خانه حیاطدار',
  'SHOP': 'مغازه',
  'COMMERCIAL': 'تجاری',
  'OFFICE': 'دفتر',
  'LAND': 'زمین',
  'GARDEN': 'باغ',
  'OLD_HOUSE': 'خانه قدیمی',
  'OTHER': 'دیگر',
};
