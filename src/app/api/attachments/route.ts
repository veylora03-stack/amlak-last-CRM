import { db } from '@/lib/db';
import { requirePermission, createAuditLog, AUDIT_ACTIONS, jsonResponse, errorResponse, getPaginationParams, paginatedResponse } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { createLogger } from '@/lib/logger';
const log = createLogger('Attachments');

// Uploads live OUTSIDE the build so `next build` / standalone rebuilds never
// wipe user files. Prefer the UPLOADS_DIR env var (VPS/Docker must set it to a
// stable absolute path, e.g. /var/data/amlak-crm/uploads). The default
// <cwd>/data/uploads keeps dev and test runs deterministic; files are served
// through the /uploads -> /api/uploads rewrite (see next.config.ts), not as
// static public/ assets.
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), 'data', 'uploads');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

// Ensure uploads directory exists
function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

// ── H2 FIX: Generate a unique filename with path traversal protection ──
// Strip path components, keep only the basename, and sanitize characters
function generateUniqueFileName(originalName: string): string {
  // Strip directory traversal components (../../../ etc.)
  const safeName = path.basename(originalName);
  const ext = path.extname(safeName) || '';
  const baseName = safeName.replace(/\.[^.]+$/, '');
  // Replace any remaining non-alphanumeric characters (allow CJK/Persian)
  const sanitizedBase = baseName.replace(/[^a-zA-Z0-9_\-\u0600-\u06FF\u4e00-\u9fff]/g, '_');
  return `${sanitizedBase}_${Date.now()}${ext}`;
}

export async function GET(request: NextRequest) {
  try {
    // C10+C11 FIX: Auth + RBAC — need either CUSTOMER_READ or PROPERTY_READ
    // Capture userId for consultant scope filtering
    let authUserId: string | null = null;
    let authRole: string | null = null;
    const authCustomer = await requirePermission(request, 'CUSTOMER_READ');
    if (authCustomer instanceof NextResponse) {
      const authProperty = await requirePermission(request, 'PROPERTY_READ');
      if (authProperty instanceof NextResponse) return authProperty;
      authUserId = authProperty.userId;
      authRole = authProperty.role;
    } else {
      authUserId = authCustomer.userId;
      authRole = authCustomer.role;
    }

    const searchParams = new URL(request.url).searchParams;
    const customerId = searchParams.get('customerId');
    const propertyId = searchParams.get('propertyId');
    const contactLogId = searchParams.get('contactLogId');
    const contractId = searchParams.get('contractId');

    const where: Record<string, unknown> = {};
    if (customerId) where.customerId = customerId;
    if (propertyId) where.propertyId = propertyId;
    if (contactLogId) where.contactLogId = contactLogId;
    if (contractId) where.contractId = contractId;

    // Pagination
    const { page, pageSize, skip, take } = getPaginationParams(request);
    const orderBy = { createdAt: 'desc' as const };

    const [attachments, total] = await Promise.all([
      db.attachment.findMany({
        where,
        orderBy,
        skip,
        take,
      }),
      db.attachment.count({ where }),
    ]);

    return jsonResponse(paginatedResponse(attachments, total, page, pageSize));
  } catch (error) {
    log.error('Attachments GET error:', error);
    return errorResponse('خطا در دریافت فایل‌های ضمیمه', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const customerId = formData.get('customerId') as string | null;
    const propertyId = formData.get('propertyId') as string | null;
    const contactLogId = formData.get('contactLogId') as string | null;
    const contractId = formData.get('contractId') as string | null;
    const description = formData.get('description') as string | null;

    if (!file) return errorResponse('فایل الزامی است', 400);

    // C11 FIX: Single auth call instead of double — permission depends on entity type
    let authUserId = 'system';
    const perm = customerId ? 'CUSTOMER_CREATE' : propertyId ? 'PROPERTY_CREATE' : contractId ? 'CONTRACT_CREATE' : 'CUSTOMER_CREATE';
    const authResult = await requirePermission(request, perm);
    if (authResult instanceof NextResponse) return authResult;
    authUserId = authResult.userId;

    // Validate file size (max 5MB)
    if (file.size > MAX_FILE_SIZE) {
      return errorResponse('حجم فایل نباید بیشتر از ۵ مگابایت باشد', 400);
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return errorResponse('فقط فایل‌های تصویر، PDF و Word مجاز هستند', 400);
    }

    // Save file to filesystem instead of base64 in DB
    ensureUploadsDir();
    const uniqueName = generateUniqueFileName(file.name);
    const absoluteFilePath = path.resolve(UPLOADS_DIR, uniqueName);
    // ── H2 FIX: Verify resolved path is still inside UPLOADS_DIR (double-check) ──
    // Append path.sep so a sibling dir like `uploads_evil` cannot pass the prefix check.
    if (!absoluteFilePath.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
      return errorResponse('نام فایل نامعتبر', 400);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(absoluteFilePath, buffer);

    // Store relative URL in DB
    const dbFilePath = `/uploads/${uniqueName}`;

    const attachment = await db.attachment.create({
      data: {
        customerId: customerId || null,
        propertyId: propertyId || null,
        contractId: contractId || null,
        contactLogId: contactLogId || null,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        filePath: dbFilePath,
      },
    });

    // Audit log using createAuditLog + proper action
    const entityType = customerId ? 'Customer' : propertyId ? 'Property' : contractId ? 'RentalContract' : 'Attachment';
    const entityId = customerId || propertyId || contractId || attachment.id;

    await createAuditLog({
      userId: authUserId,
      action: customerId ? AUDIT_ACTIONS.UPDATE_CUSTOMER : propertyId ? AUDIT_ACTIONS.UPDATE_PROPERTY : AUDIT_ACTIONS.UPDATE_CONTRACT,
      entityType,
      entityId,
      newValue: JSON.stringify({ fileName: file.name, fileSize: file.size, fileType: file.type, filePath: dbFilePath }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse(attachment, 201);
  } catch (error) {
    log.error('Attachments POST error:', error);
    return errorResponse('خطا در آپلود فایل', 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Accept ID from request body (more secure than query param for DELETE)
    let id: string | null = null;

    // Try to read body first (preferred method)
    try {
      const body = await request.json();
      id = body.id;
    } catch {
      // If no body, fall back to query param
      const params = new URL(request.url).searchParams;
      id = params.get('id');
    }

    if (!id) return errorResponse('شناسه فایل الزامی است', 400);

    const attachment = await db.attachment.findUnique({ where: { id } });
    if (!attachment) return errorResponse('فایل پیدا نشد', 404);

    // C11 FIX: Single auth call instead of double — permission depends on entity type
    const delPerm = attachment.customerId ? 'CUSTOMER_DELETE' : attachment.propertyId ? 'PROPERTY_DELETE' : attachment.contractId ? 'CONTRACT_DELETE' : 'CUSTOMER_DELETE';
    const authResult = await requirePermission(request, delPerm);
    if (authResult instanceof NextResponse) return authResult;
    const deleteUserId = authResult.userId;

    // Delete file from filesystem if it's a local upload
    if (attachment.filePath.startsWith('/uploads/')) {
      const absolutePath = path.join(UPLOADS_DIR, attachment.filePath.replace('/uploads/', ''));
      try {
        if (fs.existsSync(absolutePath)) {
          fs.unlinkSync(absolutePath);
        }
      } catch (fsError) {
        // Filesystem deletion failure should not block DB deletion
        log.error('Failed to delete file from filesystem:', fsError);
      }
    }

    // Delete from DB
    await db.attachment.delete({ where: { id } });

    // Audit log
    const entityType = attachment.customerId ? 'Customer' : attachment.propertyId ? 'Property' : attachment.contractId ? 'RentalContract' : 'Attachment';
    const entityId = attachment.customerId || attachment.propertyId || attachment.contractId || id;

    await createAuditLog({
      userId: deleteUserId,
      action: attachment.customerId ? AUDIT_ACTIONS.DELETE_CUSTOMER : attachment.propertyId ? AUDIT_ACTIONS.DELETE_PROPERTY : AUDIT_ACTIONS.DELETE_CONTRACT,
      entityType,
      entityId,
      oldValue: JSON.stringify({ fileName: attachment.fileName, filePath: attachment.filePath }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'فایل حذف شد' });
  } catch (error) {
    log.error('Attachments DELETE error:', error);
    return errorResponse('خطا در حذف فایل', 500);
  }
}
