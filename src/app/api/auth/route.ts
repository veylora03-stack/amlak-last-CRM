import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createSessionToken, setSessionCookie } from '@/lib/auth';
import { createAuditLog, sanitizeAuditData, AUDIT_ACTIONS } from '@/lib/audit';
import { jsonResponse, errorResponse, JsonParseError, parseRequestBody, getIranToday } from '@/lib/api-helpers';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { COOKIE_SECURE, COOKIE_PATH, COOKIE_SAME_SITE } from '@/lib/config';

const log = createLogger('Auth');

// ── Rate limiting is now handled entirely by middleware.ts ──
// The middleware runs before this route handler and enforces per-IP rate limits
// on the /api/auth endpoint. The duplicate rate limiter that was previously
// here has been removed to avoid double-counting and potential flakiness.
// Production behavior: 5 attempts / 15 minutes (configurable via env vars).

export async function POST(request: NextRequest) {
  try {
    // ── Rate limiting is handled by middleware.ts (runs before this handler) ──
    // No need to check rate limits here — the middleware already enforces them.

    const body = await parseRequestBody(request);
    const { email, password } = body;

    if (!email || !password) {
      return errorResponse(ERRORS.AUTH_EMAIL_PASSWORD_REQUIRED, 400);
    }

    // Find user by email
    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        password: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });

    if (!user) {
      // ── L2 FIX: Audit log for failed login — skip if userId doesn't exist in DB ──
      // Don't create audit log with non-existent userId to avoid FK constraint violation
      log.warn('Login failed: user not found', { email });
      return errorResponse(ERRORS.AUTH_INVALID_CREDENTIALS, 401);
    }

    if (!user.isActive) {
      return errorResponse(ERRORS.AUTH_ACCOUNT_INACTIVE, 403);
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      // Audit log for failed login — wrapped in try/catch to avoid FK errors blocking the response
      try {
        await createAuditLog({
          userId: user.id,
          action: AUDIT_ACTIONS.LOGIN_FAILED,
          entityType: 'User',
          entityId: user.id,
          newValue: JSON.stringify({ reason: 'wrong_password', attemptedEmail: email }),
          ipAddress: request.headers.get('x-forwarded-for') || null,
        });
      } catch (auditError) {
        log.error('Audit log error (non-blocking):', auditError);
      }
      return errorResponse(ERRORS.AUTH_INVALID_CREDENTIALS, 401);
    }

    // ── Create session token ──
    const sessionToken = createSessionToken(user.id, user.role);
    log.info('Login successful', { userId: user.id, role: user.role });

    // Return user info (without password)
    const userInfo = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt,
    };

    // Audit log for successful login (non-blocking)
    await createAuditLog({
      userId: user.id,
      action: AUDIT_ACTIONS.LOGIN,
      entityType: 'User',
      entityId: user.id,
      newValue: JSON.stringify(userInfo),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Get unread notifications count
    const unreadNotifications = await db.notification.count({
      where: { userId: user.id, isRead: false },
    });

    // ── M4 FIX: Get today's followups count using Iran timezone ──
    const { today, tomorrow } = getIranToday();

    const todayFollowups = await db.followUp.count({
      where: {
        userId: user.id,
        completed: false,
        dueDate: { gte: today, lt: tomorrow },
      },
    });

    // ── Build response WITHOUT session token in body (CRITICAL fix: token in body is XSS-extractable) ──
    // Token is set ONLY via HttpOnly cookie below — never exposed to JavaScript
    const response = jsonResponse({
      user: userInfo,
      session: {
        userId: user.id,
        role: user.role,
        // token is NOT included in response body — only in HttpOnly cookie
      },
      stats: {
        unreadNotifications,
        todayFollowups,
      },
    });

    // ── Set session cookie ──
    setSessionCookie(response, sessionToken);

    return response;
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Auth POST error', error);
    return errorResponse(ERRORS.CRUD_GET_ERROR('ورود'), 500);
  }
}

// ── Logout endpoint ──
export async function DELETE(request: NextRequest) {
  const response = jsonResponse({ message: 'با موفقیت از سیستم خارج شدید' });
  // Clear session cookie
  response.cookies.set('session_token', '', {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    maxAge: 0,
    path: COOKIE_PATH,
  });
  return response;
}
