import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { SESSION_SECRET, COOKIE_SECURE, COOKIE_SAME_SITE, COOKIE_MAX_AGE, COOKIE_PATH, TOKEN_EXPIRY_MS } from '@/lib/config';

// ── HMAC-SHA256 signed session token ──
// Format: {userId}:{role}:{timestamp}:{hmac-sha256-signature}
// Uses Node.js crypto for cryptographically secure signing
// Phase 6: SESSION_SECRET now comes from config.ts with strict validation (min 32 chars, no prod fallback)

// ── C2 FIX: HMAC-SHA256 signature (replaces weak DJB2 hash) ──
function createSignature(payload: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
}

export function createSessionToken(userId: string, role: string): string {
  const timestamp = Date.now();
  const payload = `${userId}:${role}:${timestamp}`;
  const signature = createSignature(payload);
  return `${payload}:${signature}`;
}

// ── Token verification ──
export function verifySessionToken(token: string): { userId: string; role: string; valid: boolean } | null {
  if (!token) return null;

  const parts = token.split(':');
  if (parts.length !== 4) return null;

  const [userId, role, timestamp, signature] = parts;
  const payload = `${userId}:${role}:${timestamp}`;
  const expectedSignature = createSignature(payload);

  if (signature !== expectedSignature) return null;

  // Check expiry
  const tokenAge = Date.now() - parseInt(timestamp);
  if (tokenAge > TOKEN_EXPIRY_MS) return null;

  return { userId, role, valid: true };
}

// ── Get authenticated user from request ──
export async function getSessionUser(request: NextRequest): Promise<{
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
} | null> {
  // 1. Try Authorization header (Bearer token)
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const session = verifySessionToken(token);
    if (session?.valid) {
      const user = await db.user.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true, name: true, role: true, isActive: true, mustChangePassword: true },
      });
      if (user && user.isActive) return user;
    }
  }

  // 2. Try session_token cookie
  const cookieToken = request.cookies.get('session_token')?.value;
  if (cookieToken) {
    const session = verifySessionToken(cookieToken);
    if (session?.valid) {
      const user = await db.user.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true, name: true, role: true, isActive: true, mustChangePassword: true },
      });
      if (user && user.isActive) return user;
    }
  }

  return null;
}

// ── Set session cookie on response ──
export function setSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set('session_token', token, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    maxAge: COOKIE_MAX_AGE,
    path: COOKIE_PATH,
  });
  return response;
}

// ── Clear session cookie ──
export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set('session_token', '', {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    maxAge: 0, // Delete immediately
    path: COOKIE_PATH,
  });
  return response;
}

// ── Session Rotation ──
// If a token is stolen, rotation limits the window of exploitation.
// After ROTATION_INTERVAL_MS, a new token is issued and the old one is replaced
// in the cookie — the old token remains valid until TOKEN_EXPIRY_MS but the
// rotated cookie supersedes it on the next request.

export const ROTATION_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Check whether a session token should be rotated based on its age.
 * Returns true if the token's embedded timestamp is older than ROTATION_INTERVAL_MS.
 */
export function shouldRotateToken(token: string): boolean {
  if (!token) return false;
  const parts = token.split(':');
  if (parts.length !== 4) return false;
  const timestamp = parseInt(parts[2], 10);
  if (isNaN(timestamp)) return false;
  const tokenAge = Date.now() - timestamp;
  return tokenAge > ROTATION_INTERVAL_MS;
}

/**
 * If the token needs rotation, create and return a new token with the same
 * userId and role but a fresh timestamp. Returns null if rotation is not needed.
 */
export function rotateTokenIfNeeded(token: string): string | null {
  if (!shouldRotateToken(token)) return null;
  const parts = token.split(':');
  if (parts.length !== 4) return null;
  const [userId, role] = parts;
  return createSessionToken(userId, role);
}

// ── Role hierarchy ──
export const ROLE_HIERARCHY: Record<string, number> = {
  ADMIN: 4,
  MANAGER: 3,
  CONSULTANT: 2,
  VIEWER: 1,
};

// ── Role check ──
export function hasMinimumRole(userRole: string, requiredRole: string): boolean {
  const userLevel = ROLE_HIERARCHY[userRole] || 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;
  return userLevel >= requiredLevel;
}

// ── Permission matrix ──
export const PERMISSIONS = {
  // Customer permissions
  CUSTOMER_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CUSTOMER_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  CUSTOMER_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CUSTOMER_DELETE: ['ADMIN', 'MANAGER'],

  // Property permissions
  PROPERTY_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  PROPERTY_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  PROPERTY_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  PROPERTY_DELETE: ['ADMIN', 'MANAGER'],

  // Requirement permissions
  REQUIREMENT_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  REQUIREMENT_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  REQUIREMENT_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  REQUIREMENT_DELETE: ['ADMIN', 'MANAGER'],

  // Contract permissions
  CONTRACT_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CONTRACT_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  CONTRACT_UPDATE: ['ADMIN', 'MANAGER'],
  CONTRACT_DELETE: ['ADMIN'],

  // Follow-up permissions
  FOLLOWUP_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  FOLLOWUP_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  FOLLOWUP_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  FOLLOWUP_DELETE: ['ADMIN', 'MANAGER'],

  // Contact log permissions
  CONTACT_LOG_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CONTACT_LOG_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  CONTACT_LOG_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CONTACT_LOG_DELETE: ['ADMIN', 'MANAGER'],

  // User management permissions
  USER_CREATE: ['ADMIN'],
  USER_READ: ['ADMIN', 'MANAGER'],
  USER_UPDATE: ['ADMIN'],
  USER_DELETE: ['ADMIN'],

  // Region management
  REGION_CREATE: ['ADMIN', 'MANAGER'],
  REGION_UPDATE: ['ADMIN', 'MANAGER'],
  REGION_DELETE: ['ADMIN'],

  // Dashboard
  DASHBOARD_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],

  // Search
  SEARCH_USE: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],

  // Export
  EXPORT_DATA: ['ADMIN', 'MANAGER'],

  // Settings
  SETTINGS_READ: ['ADMIN', 'MANAGER'],
  SETTINGS_UPDATE: ['ADMIN'],

  // Audit logs
  AUDIT_LOG_READ: ['ADMIN', 'MANAGER'],

  // Notifications
  NOTIFICATION_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  NOTIFICATION_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],

  // Match actions
  MATCH_APPROVE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  MATCH_REJECT: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  MATCH_INTRODUCE: ['ADMIN', 'MANAGER', 'CONSULTANT'],

  // Lead permissions
  LEAD_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  LEAD_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  LEAD_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  LEAD_DELETE: ['ADMIN', 'MANAGER'],
  LEAD_CONVERT: ['ADMIN', 'MANAGER', 'CONSULTANT'],

  // Deal permissions
  DEAL_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  DEAL_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  DEAL_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  DEAL_DELETE: ['ADMIN', 'MANAGER'],
  DEAL_STAGE_CHANGE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  DEAL_REPORT: ['ADMIN', 'MANAGER'],

  // Activity permissions
  ACTIVITY_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  ACTIVITY_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  ACTIVITY_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  ACTIVITY_DELETE: ['ADMIN', 'MANAGER'],

  // Task permissions
  TASK_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  TASK_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  TASK_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  TASK_DELETE: ['ADMIN', 'MANAGER'],
  TASK_ASSIGN: ['ADMIN', 'MANAGER'],
} as const;

// ── Check if user has specific permission ──
export function hasPermission(userRole: string, permission: keyof typeof PERMISSIONS): boolean {
  const allowedRoles: readonly string[] = PERMISSIONS[permission];
  return allowedRoles.includes(userRole);
}

// ── Auth error response ──
import { ERRORS } from '@/lib/errors';

export function authErrorResponse(message: string = ERRORS.AUTH_REQUIRED, status: number = 401) {
  return NextResponse.json({ error: message }, { status });
}

// ── Permission error response ──
export function permissionErrorResponse(message: string = ERRORS.PERMISSION_DENIED) {
  return NextResponse.json({ error: message }, { status: 403 });
}
