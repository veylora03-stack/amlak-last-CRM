// ── POST /api/auth/change-password ──
// Phase 11: Allow users to change their password
// Required for mustChangePassword flow — users are forced to change on first login
// Body: { currentPassword: string, newPassword: string }

import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser, authErrorResponse, createSessionToken, setSessionCookie } from '@/lib/auth';
import { jsonResponse, errorResponse, parseRequestBody, JsonParseError } from '@/lib/api-helpers';
import { createAuditLog, sanitizeAuditData, AUDIT_ACTIONS } from '@/lib/audit';
import { createLogger } from '@/lib/logger';

const log = createLogger('ChangePassword');

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser(request);
    if (!sessionUser) return authErrorResponse();

    const body = await parseRequestBody(request);
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return errorResponse('رمز عبور فعلی و رمز عبور جدید الزامی هستند', 400);
    }

    // Validate new password strength
    if (newPassword.length < 8) {
      return errorResponse('رمز عبور جدید باید حداقل ۸ کاراکتر باشد', 400);
    }

    // Check for at least one uppercase, one lowercase, one digit
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasDigit = /[0-9]/.test(newPassword);

    if (!hasUpper || !hasLower || !hasDigit) {
      return errorResponse('رمز عبور جدید باید شامل حروف بزرگ، حروف کوچک و اعداد باشد', 400);
    }

    // Get user with current password
    const user = await db.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, email: true, password: true, mustChangePassword: true, name: true },
    });

    if (!user) {
      return errorResponse('کاربر یافت نشد', 404);
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      return errorResponse('رمز عبور فعلی اشتباه است', 400);
    }

    // Check new password is different from current
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      return errorResponse('رمز عبور جدید باید با رمز عبور فعلی متفاوت باشد', 400);
    }

    // Hash and update password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await db.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
      },
    });

    // Audit log
    await createAuditLog({
      userId: user.id,
      action: AUDIT_ACTIONS.UPDATE_USER,
      entityType: 'User',
      entityId: user.id,
      newValue: JSON.stringify({ action: 'password_changed', mustChangePassword: false }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    log.info('Password changed successfully', { userId: user.id, wasForced: user.mustChangePassword });

    // ── Security: Issue a new session token after password change ──
    // This invalidates the old token on the client by replacing the cookie.
    // NOTE: Full server-side revocation of all existing sessions would require
    // a session store (e.g., DB table or Redis) to track and invalidate tokens.
    // The current HMAC-signed tokens are stateless, so only the cookie is rotated here.
    const newToken = createSessionToken(user.id, sessionUser.role);
    const response = NextResponse.json({
      success: true,
      message: 'رمز عبور با موفقیت تغییر کرد',
      mustChangePassword: false,
    });
    setSessionCookie(response, newToken);
    return response;
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Change password error:', error);
    return errorResponse('خطا در تغییر رمز عبور', 500);
  }
}
