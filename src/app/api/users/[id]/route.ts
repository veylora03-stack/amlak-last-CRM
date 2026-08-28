import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, sanitizeAuditData, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
const log = createLogger('User');

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'USER_READ');
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;
    const user = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) return errorResponse('کاربر یافت نشد', 404);
    return jsonResponse(user);
  } catch (error) {
    log.error('User GET error:', error);
    return errorResponse('خطا در دریافت اطلاعات کاربر', 500);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Only ADMIN can update users
    const authResult = await requirePermission(request, 'USER_UPDATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId: sessionUserId } = authResult;

    const { id } = await params;
    // ── M8 FIX: Use parseRequestBody for safe JSON parsing ──
    const body = await parseRequestBody(request);

    const existing = await db.user.findUnique({ where: { id } });
    if (!existing) return errorResponse('کاربر یافت نشد', 404);

    // ── SELF-GUARD: an admin must not demote or deactivate their own account ──
    // (the DELETE route already blocks self-deletion; this closes the same lockout
    //  vector through PUT — otherwise the only admin could demote/deactivate
    //  themselves and leave the system with zero admins)
    const isSelf = id === sessionUserId;
    const roleChanged = body.role !== undefined && body.role !== existing.role;
    if (isSelf && (roleChanged || body.isActive === false)) {
      return errorResponse('شما نمی‌توانید نقش یا وضعیت فعال حساب خود را تغییر دهید', 400);
    }

    // ── LAST-ADMIN GUARD: never leave the system with zero active admins ──
    const targetRole = body.role !== undefined ? body.role : existing.role;
    const targetActive = body.isActive !== undefined ? body.isActive : existing.isActive;
    const demotingOrDeactivatingAdmin =
      existing.role === 'ADMIN' && (targetRole !== 'ADMIN' || !targetActive);
    if (demotingOrDeactivatingAdmin) {
      const activeAdmins = await db.user.count({
        where: { role: 'ADMIN', isActive: true, deletedAt: null, NOT: { id } },
      });
      if (activeAdmins === 0) {
        return errorResponse('غیرفعال کردن آخرین ادمین فعال مجاز نیست', 400);
      }
    }

    const updateData: Record<string, unknown> = {};
    if (body.name !== undefined) updateData.name = body.name;
    const VALID_ROLES = ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'];
    if (body.role !== undefined) {
      if (!VALID_ROLES.includes(body.role)) {
        return errorResponse('نقش وارد شده معتبر نیست', 400);
      }
      updateData.role = body.role;
    }
    if (body.isActive !== undefined) updateData.isActive = body.isActive;
    if (body.mustChangePassword !== undefined) updateData.mustChangePassword = body.mustChangePassword;

    // Validate email uniqueness if email is being changed
    if (body.email !== undefined && body.email !== existing.email) {
      const duplicateEmail = await db.user.findUnique({ where: { email: body.email } });
      if (duplicateEmail) {
        return errorResponse('این ایمیل قبلاً ثبت شده است', 409);
      }
      updateData.email = body.email;
    }

    // If password is being changed, hash it with bcrypt.
    // ── FIX: same strength policy as create-user and change-password ──
    if (body.password) {
      if (body.password.length < 8) {
        return errorResponse('رمز عبور باید حداقل ۸ کاراکتر باشد', 400);
      }
      const hasUpper = /[A-Z]/.test(body.password);
      const hasLower = /[a-z]/.test(body.password);
      const hasDigit = /[0-9]/.test(body.password);
      if (!hasUpper || !hasLower || !hasDigit) {
        return errorResponse('رمز عبور باید شامل حروف بزرگ، حروف کوچک و اعداد باشد', 400);
      }
      updateData.password = await bcrypt.hash(body.password, 10);
      // Force the user to change it on next login (admin-reset flow)
      updateData.mustChangePassword = true;
    }

    const user = await db.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Audit log using createAuditLog with session userId
    await createAuditLog({
      userId: sessionUserId, // Use session userId, not the target user's id
      action: AUDIT_ACTIONS.UPDATE_USER,
      entityType: 'User',
      entityId: id,
      oldValue: JSON.stringify({ name: existing.name, email: existing.email, role: existing.role, isActive: existing.isActive }),
      newValue: JSON.stringify(serializeBigInt(sanitizeAuditData(body))),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(user);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('User PUT error:', error);
    return errorResponse(ERRORS.USER_UPDATE_ERROR, 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Only ADMIN can delete (soft-delete via isActive=false)
    const authResult = await requirePermission(request, 'USER_DELETE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId: sessionUserId } = authResult;

    const { id } = await params;

    // ── L6 FIX: Prevent self-deletion ──
    if (id === sessionUserId) {
      return errorResponse('شما نمی‌توانید حساب کاربری خود را غیرفعال کنید', 400);
    }

    const existing = await db.user.findUnique({ where: { id } });
    if (!existing) return errorResponse('کاربر یافت نشد', 404);

    // Soft delete - deactivate and set deletedAt timestamp
    await db.user.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });

    // Audit log using createAuditLog with session userId
    await createAuditLog({
      userId: sessionUserId, // Use session userId, not the target user's id
      action: AUDIT_ACTIONS.DELETE_USER,
      entityType: 'User',
      entityId: id,
      oldValue: JSON.stringify({ name: existing.name, email: existing.email }),
      newValue: null,
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'کاربر با موفقیت غیرفعال شد', id });
  } catch (error) {
    log.error('User DELETE error:', error);
    return errorResponse(ERRORS.USER_DELETE_ERROR, 500);
  }
}
