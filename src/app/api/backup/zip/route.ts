import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, createAuditLog, jsonResponse, errorResponse } from '@/lib/api-helpers';
import { buildBackupZip, restoreFromBackupZip } from '@/lib/backup-zip';
import { createLogger } from '@/lib/logger';

const log = createLogger('BackupZip');
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 MB safety cap

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 بایت';
  const k = 1024;
  const sizes = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ── GET /api/backup/zip — Download full backup as ZIP ──
export async function GET(request: NextRequest) {
  const authResult = await requirePermission(request, 'SETTINGS_READ');
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  try {
    const { buffer, manifest } = await buildBackupZip();
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    const filename = `amlak-backup-${stamp}.zip`;

    // Audit log — non-fatal (must not block the download itself)
    try {
      await createAuditLog({
        userId,
        action: 'EXPORT_BACKUP_ZIP',
        entityType: 'Backup',
        entityId: filename,
        newValue: JSON.stringify({ filename, totalRows: manifest.totalRows, tables: Object.keys(manifest.tables).length }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
    } catch (e) { log.warn('backup export audit failed', e); }

    log.info(`ZIP backup downloaded: ${filename} (${buffer.length} bytes, ${manifest.totalRows} rows)`);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(buffer.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    log.error('ZIP backup export failed:', error);
    return errorResponse('خطا در ساخت فایل پشتیبان', 500);
  }
}

// ── POST /api/backup/zip — Restore from uploaded ZIP (replaces ALL data) ──
export async function POST(request: NextRequest) {
  const authResult = await requirePermission(request, 'SETTINGS_UPDATE');
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  try {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return errorResponse('فایل پشتیبان ارسال نشده است', 400);
    }
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return errorResponse('فایل پشتیبان ارسال نشده است', 400);
    }
    if (file.size === 0) {
      return errorResponse('فایل ارسال‌شده خالی است', 400);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return errorResponse(`حجم فایل بیش از حد مجاز است (${formatBytes(MAX_UPLOAD_BYTES)})`, 400);
    }
    if (!file.name.toLowerCase().endsWith('.zip')) {
      return errorResponse('فقط فایل زیپ (.zip) پشتیبانی می‌شود', 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await restoreFromBackupZip(buffer);

    // Audit log — non-fatal (the restored User table may not contain this admin)
    try {
      await createAuditLog({
        userId,
        action: 'RESTORE_BACKUP_ZIP',
        entityType: 'Backup',
        entityId: file.name,
        newValue: JSON.stringify({
          filename: file.name,
          size: file.size,
          totalRows: result.totalRows,
          keysRestored: result.keysRestored,
          restoredAt: new Date().toISOString(),
        }),
        ipAddress: request.headers.get('x-forwarded-for') || null,
      });
    } catch (e) { log.warn('restore audit failed (user may not exist in restored data)', e); }

    return jsonResponse({
      message: result.keysRestored
        ? 'بازیابی کامل شد. کلیدهای رمزنگاری هم بازگردانده شدند — لطفاً یک‌بار سیستم را ری‌استارت کنید و صفحه را دوباره بارگذاری کنید.'
        : 'بازیابی کامل شد — لطفاً صفحه را دوباره بارگذاری کنید.',
      totalRows: result.totalRows,
      tables: result.tables,
      keysRestored: result.keysRestored,
      fkViolations: result.fkViolations,
      backupCreatedAt: result.backupCreatedAt,
    });
  } catch (error) {
    log.error('ZIP restore failed:', error);
    const msg = error instanceof Error ? error.message : 'خطا در بازیابی فایل پشتیبان';
    return errorResponse(msg, 500);
  }
}
