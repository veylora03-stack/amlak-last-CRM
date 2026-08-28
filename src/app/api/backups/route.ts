import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, parseRequestBody, AUDIT_ACTIONS, createAuditLog, jsonResponse, errorResponse, validateStringLength } from '@/lib/api-helpers';
import { createBackup, listBackups, restoreFromBackup, deleteBackup, getBackupStats } from '@/lib/backup';
import { ERRORS } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
const log = createLogger('Backups');

// ── GET /api/backups — List all backups ──
export async function GET(request: NextRequest) {
  const authResult = await requirePermission(request, 'SETTINGS_READ');
  if (authResult instanceof NextResponse) return authResult;

  try {
    const backups = listBackups();
    const stats = getBackupStats();

    return jsonResponse({
      backups: backups.map(b => ({
        filename: b.filename,
        size: b.size,
        sizeFormatted: formatBytes(b.size),
        createdAt: b.createdAt.toISOString(),
        label: b.label || null,
      })),
      stats: {
        totalBackups: stats.totalBackups,
        totalSize: stats.totalSize,
        totalSizeFormatted: formatBytes(stats.totalSize),
        oldestBackup: stats.oldestBackup?.toISOString() || null,
        newestBackup: stats.newestBackup?.toISOString() || null,
      },
    });
  } catch (error) {
    return errorResponse(ERRORS.SERVER_ERROR, 500);
  }
}

// ── POST /api/backups — Create a new backup ──
export async function POST(request: NextRequest) {
  const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  try {
    // C8 FIX: Use parseRequestBody instead of raw request.json()
    let label: string | undefined;
    try {
      const body = await parseRequestBody(request);
      label = body.label;
    } catch {
      // No body or invalid JSON — use default label
    }

    // C9 FIX: Validate label length
    if (label) {
      const strErr = validateStringLength('برچسب', label, 200);
      if (strErr) return strErr;
    }

    const backup = await createBackup(label);

    // C5 FIX: Audit log for backup creation
    await createAuditLog({
      userId,
      action: 'CREATE_BACKUP',
      entityType: 'Backup',
      entityId: backup.filename,
      newValue: JSON.stringify({ filename: backup.filename, size: backup.size, label: backup.label || null }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({
      message: 'نسخه پشتیبان با موفقیت ایجاد شد',
      backup: {
        filename: backup.filename,
        size: backup.size,
        sizeFormatted: formatBytes(backup.size),
        createdAt: backup.createdAt.toISOString(),
        label: backup.label || null,
      },
    }, 201);
  } catch (error) {
    return errorResponse('خطا در ایجاد نسخه پشتیبان', 500);
  }
}

// ── PUT /api/backups — Restore from a backup ──
export async function PUT(request: NextRequest) {
  const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  try {
    // C8 FIX: Use parseRequestBody instead of raw request.json()
    const body = await parseRequestBody(request);
    const { filename } = body;

    if (!filename) {
      return errorResponse('نام فایل پشتیبان الزامی است', 400);
    }

    // C9 FIX: Validate filename length
    const strErr = validateStringLength('نام فایل', filename, 255);
    if (strErr) return strErr;

    await restoreFromBackup(filename);

    // C5 FIX: Audit log for backup restore (extremely sensitive operation)
    await createAuditLog({
      userId,
      action: 'RESTORE_BACKUP',
      entityType: 'Backup',
      entityId: filename,
      newValue: JSON.stringify({ filename, restoredAt: new Date().toISOString() }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({
      message: 'پایگاه داده با موفقیت از نسخه پشتیبان بازیابی شد. لطفاً سیستم را دوباره بارگذاری کنید.',
    });
  } catch (error) {
    return errorResponse('خطا در بازیابی از نسخه پشتیبان', 500);
  }
}

// ── DELETE /api/backups — Delete a backup ──
export async function DELETE(request: NextRequest) {
  const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  try {
    // C8 FIX: Use parseRequestBody instead of raw request.json()
    const body = await parseRequestBody(request);
    const { filename } = body;

    if (!filename) {
      return errorResponse('نام فایل پشتیبان الزامی است', 400);
    }

    // C9 FIX: Validate filename length
    const strErr = validateStringLength('نام فایل', filename, 255);
    if (strErr) return strErr;

    const deleted = deleteBackup(filename);
    if (!deleted) {
      return errorResponse('فایل پشتیبان یافت نشد', 404);
    }

    // C5 FIX: Audit log for backup deletion
    await createAuditLog({
      userId,
      action: 'DELETE_BACKUP',
      entityType: 'Backup',
      entityId: filename,
      oldValue: JSON.stringify({ filename }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    return jsonResponse({ message: 'نسخه پشتیبان حذف شد' });
  } catch (error) {
    return errorResponse('خطا در حذف نسخه پشتیبان', 500);
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 بایت';
  const k = 1024;
  const sizes = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
