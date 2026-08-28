import { db } from '@/lib/db';
import { requirePermission, AUDIT_ACTIONS, createAuditLog, sanitizeAuditData, getBooleanFilter, getPaginationParams, getSearchParams, paginatedResponse, jsonResponse, errorResponse, serializeBigInt, JsonParseError, parseRequestBody, validateStringLength } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
const log = createLogger('Users');

const VALID_ROLES = ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'];

export async function GET(request: NextRequest) {
  try {
    const authResult = await requirePermission(request, 'USER_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    const where: Record<string, unknown> = {};

    // Consultant scope: only their own user record
    if (role === 'CONSULTANT') {
      where.id = userId;
    }

    // Role filter
    const roleFilter = params.get('role');
    if (roleFilter) {
      where.role = roleFilter;
    }

    // Include inactive users for admin
    const includeInactive = getBooleanFilter(params, 'includeInactive');
    if (!includeInactive) {
      where.isActive = true;
    }

    // Search query
    const search = params.get('search');
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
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
        skip,
        take,
        orderBy: { name: 'asc' },
      }),
      db.user.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(users, total, page, pageSize));
  } catch (error) {
    log.error('Users GET error:', error);
    return errorResponse(ERRORS.USER_GET_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    // Only ADMIN can create users
    const authResult = await requirePermission(request, 'USER_CREATE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId: sessionUserId } = authResult;

    // ── M8 FIX: Use parseRequestBody for safe JSON parsing ──
    const body = await parseRequestBody(request);

    // Validate required fields
    if (!body.email || !body.password || !body.name) {
      return errorResponse('ایمیل، رمز عبور و نام الزامی هستند', 400);
    }

    // ── SECURITY FIX: Validate string lengths ──
    const nameLenError = validateStringLength('نام', body.name, 200);
    if (nameLenError) return nameLenError;

    const emailLenError = validateStringLength('ایمیل', body.email, 200);
    if (emailLenError) return emailLenError;

    const passwordLenError = validateStringLength('رمز عبور', body.password, 128);
    if (passwordLenError) return passwordLenError;

    // Validate role is one of: ADMIN, MANAGER, CONSULTANT, VIEWER
    if (body.role && !VALID_ROLES.includes(body.role)) {
      return errorResponse('نقش باید یکی از: ADMIN, MANAGER, CONSULTANT, VIEWER باشد', 400);
    }

    // Validate password strength (same requirements as change-password)
    if (body.password.length < 8) {
      return errorResponse('رمز عبور باید حداقل ۸ کاراکتر باشد', 400);
    }
    const hasUpper = /[A-Z]/.test(body.password);
    const hasLower = /[a-z]/.test(body.password);
    const hasDigit = /[0-9]/.test(body.password);
    if (!hasUpper || !hasLower || !hasDigit) {
      return errorResponse('رمز عبور باید شامل حروف بزرگ، حروف کوچک و اعداد باشد', 400);
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return errorResponse('فرمت ایمیل نامعتبر است', 400);
    }

    // Check duplicate email
    const existing = await db.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return errorResponse('این ایمیل قبلاً ثبت شده است', 409);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(body.password, 12);

    const user = await db.user.create({
      data: {
        email: body.email,
        password: hashedPassword,
        name: body.name,
        role: body.role || 'CONSULTANT',
        isActive: body.isActive !== undefined ? body.isActive : true,
        mustChangePassword: body.mustChangePassword !== undefined ? body.mustChangePassword : true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });

    // Audit log using createAuditLog with session userId
    await createAuditLog({
      userId: sessionUserId, // Use session userId, not body.createdById
      action: AUDIT_ACTIONS.CREATE_USER,
      entityType: 'User',
      entityId: user.id,
      newValue: JSON.stringify({ name: user.name, email: user.email, role: user.role }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(user, 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Users POST error:', error);
    return errorResponse('خطا در ایجاد کاربر جدید', 500);
  }
}
