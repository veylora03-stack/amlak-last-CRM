import { db } from '@/lib/db';
import {
  requirePermission,
  jsonResponse,
  errorResponse,
  createAuditLog,
  AUDIT_ACTIONS,
  JsonParseError,
  parseRequestBody,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { settingsCache, invalidateSettingsCache } from '@/lib/cache';

const log = createLogger('Settings');

// ── Whitelist of allowed setting keys ──
// ── M1 FIX: Expanded whitelist to cover all frontend settings with consistent naming ──
const ALLOWED_SETTING_KEYS = new Set([
  // Company info
  'COMPANY_NAME', 'COMPANY_PHONE', 'COMPANY_ADDRESS', 'PRINT_HEADER',
  // Status colors
  'STATUS_COLOR_AVAILABLE', 'STATUS_COLOR_RENTED_BY_US', 'STATUS_COLOR_RENTED_BY_OTHERS',
  'STATUS_COLOR_RESERVED', 'STATUS_COLOR_NEGOTIATING', 'STATUS_COLOR_EXPIRED', 'STATUS_COLOR_OVERDUE',
  // Match weights
  'MATCH_WEIGHT_REGION', 'MATCH_WEIGHT_NEIGHBORHOOD', 'MATCH_WEIGHT_BUDGET', 'MATCH_WEIGHT_AREA',
  'MATCH_WEIGHT_BEDROOMS', 'MATCH_WEIGHT_PARKING_ELEVATOR', 'MATCH_WEIGHT_YEAR_BUILT',
  'MATCH_WEIGHT_FLOOR', 'MATCH_WEIGHT_DIRECTION', 'MATCH_WEIGHT_OTHER_FEATURES',
  // Tolerance
  'AREA_TOLERANCE', 'BUDGET_TOLERANCE_PERCENT',
  // Notifications
  'NOTIFICATION_CONTRACT_NEAR_END_DAYS', 'NOTIFICATION_REQUIREMENT_DEADLINE_DAYS',
  'NOTIFICATION_FOLLOWUP_OVERDUE_ENABLED', 'NOTIFICATION_DIVAR_UNCONTACTED_ENABLED',
  // Code formats
  'PROPERTY_CODE_PREFIX', 'CUSTOMER_CODE_PREFIX', 'REQUIREMENT_CODE_PREFIX', 'CONTRACT_CODE_PREFIX',
  // General settings
  'DEFAULT_CURRENCY', 'DEFAULT_LANGUAGE', 'DEFAULT_TIMEZONE',
  'EXPORT_FORMAT', 'EXPORT_LIMIT', 'SEARCH_DEFAULT_LIMIT',
  'SESSION_EXPIRY_HOURS',
  'DIVAR_API_KEY', 'DIVAR_API_URL', 'DIVAR_SYNC_ENABLED', 'DIVAR_SYNC_INTERVAL_MINUTES',
  'RENTAL_DEPOSIT_PERCENTAGE', 'RENTAL_MIN_MORTGAGE',
  'MAX_FOLLOWUPS_PER_CUSTOMER',
  'AUTO_MATCH_ENABLED', 'AUTO_MATCH_SCORE_THRESHOLD',
  'AUDIT_LOG_RETENTION_DAYS',
  'PAGINATION_DEFAULT_PAGE_SIZE', 'PAGINATION_MAX_PAGE_SIZE',
  'DASHBOARD_CACHE_TTL_MINUTES',
  'FILE_UPLOAD_MAX_SIZE_MB', 'ALLOWED_FILE_TYPES',
]);

export async function GET(request: NextRequest) {
  try {
    // ── AUTH + RBAC ──
    const authResult = await requirePermission(request, 'SETTINGS_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { role } = authResult;

    // ── Phase 6: LRU cache for settings (rarely changes, long TTL) ──
    const cachedSettings = settingsCache.get('all');
    if (cachedSettings && role !== 'MANAGER') {
      // ADMIN/CONSULTANT get full cached data (no filtering needed)
      return jsonResponse(cachedSettings);
    }

    // ── Phase 9 FIX: Add take limit to prevent unbounded query ──
    // Settings are a finite set (whitelist-controlled), but we cap at 200 for safety
    const settings = await db.appSetting.findMany({ take: 200 });
    const settingsMap: Record<string, string> = {};

    // ── L3 FIX: Hide sensitive keys from MANAGER — only ADMIN can see them ──
    const SENSITIVE_KEYS = new Set(['DIVAR_API_KEY', 'DIVAR_API_URL', 'SESSION_SECRET']);

    for (const setting of settings) {
      if (role === 'MANAGER' && SENSITIVE_KEYS.has(setting.key)) {
        settingsMap[setting.key] = '***HIDDEN***';
      } else {
        settingsMap[setting.key] = setting.value;
      }
    }

    // Cache the full settings (without filtering — filtering is role-based)
    const fullSettingsMap: Record<string, string> = {};
    for (const setting of settings) {
      fullSettingsMap[setting.key] = setting.value;
    }
    settingsCache.set('all', fullSettingsMap);

    return jsonResponse(settingsMap);
  } catch (error) {
    log.error('Settings GET error:', error);
    return errorResponse(ERRORS.SETTINGS_GET_ERROR, 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    // ── AUTH + RBAC — Only ADMIN can update settings ──
    const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    // ── M8 FIX: Use parseRequestBody for safe JSON parsing ──
    const body = await parseRequestBody(request);

    // Body should be a key-value map of settings to update
    if (typeof body !== 'object' || body === null) {
      return errorResponse('فرمت تنظیمات نامعتبر', 400);
    }

    // ── Validate setting keys against whitelist ──
    const invalidKeys = Object.keys(body).filter(key => !ALLOWED_SETTING_KEYS.has(key));
    if (invalidKeys.length > 0) {
      return errorResponse(`کلیدهای نامعتبر: ${invalidKeys.join(', ')}`, 400);
    }

    if (Object.keys(body).length === 0) {
      return errorResponse('هیچ تنظیماتی برای به‌روزرسانی مشخص نشده', 400);
    }

    // ── Get old values for audit log ──
    const existingSettings = await db.appSetting.findMany({
      where: { key: { in: Object.keys(body) } },
    });
    const oldValueMap: Record<string, string> = {};
    for (const setting of existingSettings) {
      oldValueMap[setting.key] = setting.value;
    }

    // ── Use upsert in a transaction (createMany+skipDuplicates not supported in SQLite) ──
    // NOTE: must use the interactive form — db.ts wraps write delegates with a
    // serializer that returns plain Promises, and Prisma's array-form
    // $transaction requires lazy PrismaClient promises ("All elements of the
    // array need to be Prisma Client promises").
    await db.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(body)) {
        await tx.appSetting.upsert({
          where: { key },
          update: { value: String(value) },
          create: { key, value: String(value) },
        });
      }
    });

    // ── Create audit log ──
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE_SETTINGS,
      entityType: 'Settings',
      entityId: 'app_settings',
      oldValue: JSON.stringify(oldValueMap),
      newValue: JSON.stringify(body),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // ── Phase 6: Invalidate settings cache on update ──
    invalidateSettingsCache();

    return jsonResponse({ message: 'تنظیمات با موفقیت به‌روزرسانی شد', updated: Object.keys(body).length });
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Settings PUT error:', error);
    return errorResponse(ERRORS.SETTINGS_UPDATE_ERROR, 500);
  }
}
