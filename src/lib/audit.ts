import { db } from '@/lib/db';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { invalidateDashboardCache } from '@/lib/cache';

const log = createLogger('Audit');

// ── C1 FIX: Sensitive field names that must never appear in audit logs ──
const SENSITIVE_KEYS = new Set([
  'password',
  'confirmPassword',
  'token',
  'session_token',
  'oldPassword',
  'newPassword',
  'currentPassword',
  'encryptionKey',
  'accessToken',
  'refreshToken',
  'secret',
  'apiKey',
  // PII: phone numbers & national IDs are stored encrypted in the DB —
  // they must not be written back to audit logs in plaintext either.
  'phonePrimary',
  'phoneSecondary',
  'phoneFixed',
  'nationalId',
  'nationalIdHash',
  // Emails and addresses are PII too and appear in create/update bodies.
  'email',
  'address',
]);

/**
 * Recursively remove sensitive fields from any object before it is
 * JSON-stringified into audit log oldValue / newValue.
 *
 * - Replaces sensitive key values with "[REDACTED]"
 * - Recurses into nested objects and arrays
 * - Returns a new object (does not mutate the input)
 */
export function sanitizeAuditData<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;
  if (obj instanceof Date) return obj;

  if (Array.isArray(obj)) {
    return obj.map(sanitizeAuditData) as T;
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key)) {
      result[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      result[key] = sanitizeAuditData(value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}

/**
 * Parse a JSON string, sanitize sensitive fields, and re-stringify.
 * Returns null for null/empty input. Returns the original string if
 * parsing fails (graceful degradation).
 */
function sanitizeJsonString(json: string | null | undefined): string | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    const sanitized = sanitizeAuditData(parsed);
    return JSON.stringify(sanitized);
  } catch {
    // If it's not valid JSON, return as-is (graceful degradation)
    return json;
  }
}

/**
 * Create an audit log entry for important operations.
 * Should be called after any CREATE, UPDATE, DELETE on critical entities.
 *
 * C1 FIX: oldValue and newValue are automatically sanitized to strip
 * sensitive fields (password, token, etc.) before being stored.
 */
export async function createAuditLog({
  userId,
  action,
  entityType,
  entityId,
  oldValue = null,
  newValue = null,
  ipAddress = null,
}: {
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue?: string | null;
  newValue?: string | null;
  ipAddress?: string | null;
}) {
  try {
    // C1 FIX: Sanitize oldValue / newValue to prevent plaintext password leaks
    const safeOldValue = sanitizeJsonString(oldValue);
    const safeNewValue = sanitizeJsonString(newValue);

    await db.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        oldValue: safeOldValue,
        newValue: safeNewValue,
        ipAddress,
      },
    });

    // Any audited mutation (create/update/delete of customers, properties,
    // requirements, contracts, followups, matches, …) makes the dashboard
    // counts stale. Invalidate the per-user cache so the next dashboard read
    // recomputes from the DB instead of serving a 5-minute-old snapshot.
    invalidateDashboardCache();
  } catch (error) {
    // Audit log failure should not break the main operation
    log.error('Audit log creation failed:', error);
  }
}

// Standard action names
export const AUDIT_ACTIONS = {
  CREATE_PROPERTY: 'CREATE_PROPERTY',
  UPDATE_PROPERTY: 'UPDATE_PROPERTY',
  DELETE_PROPERTY: 'DELETE_PROPERTY',
  CHANGE_PROPERTY_STATUS: 'CHANGE_PROPERTY_STATUS',

  CREATE_CUSTOMER: 'CREATE_CUSTOMER',
  UPDATE_CUSTOMER: 'UPDATE_CUSTOMER',
  DELETE_CUSTOMER: 'DELETE_CUSTOMER',

  CREATE_REQUIREMENT: 'CREATE_REQUIREMENT',
  UPDATE_REQUIREMENT: 'UPDATE_REQUIREMENT',
  DELETE_REQUIREMENT: 'DELETE_REQUIREMENT',

  CREATE_CONTRACT: 'CREATE_CONTRACT',
  UPDATE_CONTRACT: 'UPDATE_CONTRACT',
  DELETE_CONTRACT: 'DELETE_CONTRACT',

  CREATE_FOLLOWUP: 'CREATE_FOLLOWUP',
  COMPLETE_FOLLOWUP: 'COMPLETE_FOLLOWUP',

  CREATE_CONTACT_LOG: 'CREATE_CONTACT_LOG',

  APPROVE_MATCH: 'APPROVE_MATCH',
  REJECT_MATCH: 'REJECT_MATCH',
  INTRODUCE_PROPERTY: 'INTRODUCE_PROPERTY',

  CREATE_USER: 'CREATE_USER',
  UPDATE_USER: 'UPDATE_USER',
  DELETE_USER: 'DELETE_USER',

  LOGIN: 'LOGIN',
  LOGIN_FAILED: 'LOGIN_FAILED',

  CREATE_REGION: 'CREATE_REGION',
  UPDATE_REGION: 'UPDATE_REGION',
  DELETE_REGION: 'DELETE_REGION',
  RESTORE_REGION: 'RESTORE_REGION',
  CREATE_NEIGHBORHOOD: 'CREATE_NEIGHBORHOOD',
  UPDATE_NEIGHBORHOOD: 'UPDATE_NEIGHBORHOOD',
  DELETE_NEIGHBORHOOD: 'DELETE_NEIGHBORHOOD',
  RESTORE_NEIGHBORHOOD: 'RESTORE_NEIGHBORHOOD',

  UPDATE_SETTINGS: 'UPDATE_SETTINGS',

  BULK_ACTION: 'BULK_ACTION',

  // Lead actions
  CREATE_LEAD: 'CREATE_LEAD',
  UPDATE_LEAD: 'UPDATE_LEAD',
  DELETE_LEAD: 'DELETE_LEAD',
  CONVERT_LEAD: 'CONVERT_LEAD',
  LEAD_STATUS_CHANGE: 'LEAD_STATUS_CHANGE',
  LEAD_SCORE_CHANGE: 'LEAD_SCORE_CHANGE',

  // Deal actions
  CREATE_DEAL: 'CREATE_DEAL',
  UPDATE_DEAL: 'UPDATE_DEAL',
  DELETE_DEAL: 'DELETE_DEAL',
  DEAL_STAGE_CHANGE: 'DEAL_STAGE_CHANGE',

  // Activity actions
  CREATE_ACTIVITY: 'CREATE_ACTIVITY',
  UPDATE_ACTIVITY: 'UPDATE_ACTIVITY',
  DELETE_ACTIVITY: 'DELETE_ACTIVITY',

  // Task actions
  CREATE_TASK: 'CREATE_TASK',
  UPDATE_TASK: 'UPDATE_TASK',
  DELETE_TASK: 'DELETE_TASK',
  TASK_ASSIGN: 'TASK_ASSIGN',
  TASK_COMPLETE: 'TASK_COMPLETE',

  // Match-Deal integration
  MATCH_CREATE_DEAL: 'MATCH_CREATE_DEAL',

  // Bulk import actions
  CUSTOMER_BULK_IMPORT: 'CUSTOMER_BULK_IMPORT',
  LEAD_BULK_IMPORT: 'LEAD_BULK_IMPORT',
  PROPERTY_BULK_IMPORT: 'PROPERTY_BULK_IMPORT',
  MATCH_RECOMPUTED: 'MATCH_RECOMPUTED',
} as const;
